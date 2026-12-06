using System.Collections.Concurrent;
using Aptabase.Features.Ingestion;
using Npgsql;

namespace Aptabase.Features.Stats;

/// <summary>
/// Contador atômico em memória por (AppId, Hora UTC) para evitar I/O de banco por requisição.
/// </summary>
public sealed class BandwidthTracker
{
    private sealed class Counter
    {
        public long InboundBytes;
        public long OutboundBytes;
        public long RequestsCount;
    }

    private readonly ConcurrentDictionary<(string AppId, DateTime BucketHour), Counter> _buckets = new();

    public void Record(string appId, long inboundBytes, long outboundBytes)
    {
        if (string.IsNullOrWhiteSpace(appId)) return;

        var now = DateTime.UtcNow;
        var bucketHour = new DateTime(now.Year, now.Month, now.Day, now.Hour, 0, 0, DateTimeKind.Utc);
        var counter = _buckets.GetOrAdd((appId, bucketHour), _ => new Counter());

        if (inboundBytes > 0) Interlocked.Add(ref counter.InboundBytes, inboundBytes);
        if (outboundBytes > 0) Interlocked.Add(ref counter.OutboundBytes, outboundBytes);
        Interlocked.Increment(ref counter.RequestsCount);
    }

    public List<(string AppId, DateTime BucketHour, long InboundBytes, long OutboundBytes, long RequestsCount)> Drain()
    {
        var snapshot = new List<(string, DateTime, long, long, long)>();
        var nowHour = new DateTime(DateTime.UtcNow.Year, DateTime.UtcNow.Month, DateTime.UtcNow.Day, DateTime.UtcNow.Hour, 0, 0, DateTimeKind.Utc);

        foreach (var entry in _buckets)
        {
            var inbound = Interlocked.Exchange(ref entry.Value.InboundBytes, 0);
            var outbound = Interlocked.Exchange(ref entry.Value.OutboundBytes, 0);
            var requests = Interlocked.Exchange(ref entry.Value.RequestsCount, 0);

            if (inbound > 0 || outbound > 0 || requests > 0)
            {
                snapshot.Add((entry.Key.AppId, entry.Key.BucketHour, inbound, outbound, requests));
            }
            else if (entry.Key.BucketHour < nowHour)
            {
                _buckets.TryRemove(entry.Key, out _);
            }
        }

        return snapshot;
    }
}

/// <summary>
/// Persiste periodicamente os contadores de banda em app_bandwidth_hourly (PostgreSQL).
/// </summary>
public sealed class BandwidthFlushService(
    BandwidthTracker tracker,
    NpgsqlDataSource dataSource,
    ILogger<BandwidthFlushService> logger) : BackgroundService
{
    private static readonly TimeSpan FlushInterval = TimeSpan.FromSeconds(30);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await Task.Delay(FlushInterval, stoppingToken);
                await FlushAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Falha ao persistir métricas de banda no PostgreSQL.");
            }
        }

        await FlushAsync(CancellationToken.None);
    }

    private async Task FlushAsync(CancellationToken cancellationToken)
    {
        var items = tracker.Drain();
        if (items.Count == 0) return;

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        await using var tx = await conn.BeginTransactionAsync(cancellationToken);

        const string sql = @"
            INSERT INTO app_bandwidth_hourly (app_id, bucket_hour, inbound_bytes, outbound_bytes, requests_count)
            VALUES (@appId, @bucketHour, @inboundBytes, @outboundBytes, @requestsCount)
            ON CONFLICT (app_id, bucket_hour) DO UPDATE SET
                inbound_bytes = app_bandwidth_hourly.inbound_bytes + EXCLUDED.inbound_bytes,
                outbound_bytes = app_bandwidth_hourly.outbound_bytes + EXCLUDED.outbound_bytes,
                requests_count = app_bandwidth_hourly.requests_count + EXCLUDED.requests_count;";

        foreach (var (appId, bucketHour, inboundBytes, outboundBytes, requestsCount) in items)
        {
            await using var cmd = new NpgsqlCommand(sql, conn, tx);
            cmd.Parameters.AddWithValue("appId", appId);
            cmd.Parameters.AddWithValue("bucketHour", bucketHour);
            cmd.Parameters.AddWithValue("inboundBytes", inboundBytes);
            cmd.Parameters.AddWithValue("outboundBytes", outboundBytes);
            cmd.Parameters.AddWithValue("requestsCount", requestsCount);
            await cmd.ExecuteNonQueryAsync(cancellationToken);
        }

        await tx.CommitAsync(cancellationToken);
    }
}

/// <summary>
/// Middleware leve que mede bytes de entrada e saída em rotas de ingestão e consulta da API.
/// </summary>
public sealed class BandwidthMiddleware(RequestDelegate next, BandwidthTracker tracker)
{
    public async Task InvokeAsync(HttpContext context)
    {
        var path = context.Request.Path.Value;
        if (path is null ||
            (!path.StartsWith("/api/v0/", StringComparison.OrdinalIgnoreCase) &&
             !path.StartsWith("/api/_stats/", StringComparison.OrdinalIgnoreCase)))
        {
            await next(context);
            return;
        }

        var inboundBytes = EstimateInboundBytes(context.Request);
        var originalBody = context.Response.Body;
        using var countingStream = new CountingStream(originalBody);
        context.Response.Body = countingStream;

        try
        {
            await next(context);
        }
        finally
        {
            context.Response.Body = originalBody;
            var appId = ResolveAppId(context);
            if (!string.IsNullOrWhiteSpace(appId))
            {
                tracker.Record(appId, inboundBytes, countingStream.BytesWritten);
            }
        }
    }

    private static long EstimateInboundBytes(HttpRequest request)
    {
        long total = request.ContentLength ?? 0;
        foreach (var header in request.Headers)
        {
            total += header.Key.Length + header.Value.ToString().Length + 4;
        }
        return total;
    }

    private static string? ResolveAppId(HttpContext context)
    {
        if (context.Items.TryGetValue(typeof(CachedApplication), out var item) &&
            item is CachedApplication cachedApp &&
            !string.IsNullOrWhiteSpace(cachedApp.Id))
        {
            return cachedApp.Id;
        }

        var queryAppId = context.Request.Query["appId"].FirstOrDefault();
        return string.IsNullOrWhiteSpace(queryAppId) ? null : queryAppId.Trim();
    }

    private sealed class CountingStream(Stream inner) : Stream
    {
        public long BytesWritten { get; private set; }
        public override bool CanRead => inner.CanRead;
        public override bool CanSeek => inner.CanSeek;
        public override bool CanWrite => inner.CanWrite;
        public override long Length => inner.Length;
        public override long Position { get => inner.Position; set => inner.Position = value; }
        public override void Flush() => inner.Flush();
        public override Task FlushAsync(CancellationToken cancellationToken) => inner.FlushAsync(cancellationToken);
        public override int Read(byte[] buffer, int offset, int count) => inner.Read(buffer, offset, count);
        public override long Seek(long offset, SeekOrigin origin) => inner.Seek(offset, origin);
        public override void SetLength(long value) => inner.SetLength(value);

        public override void Write(byte[] buffer, int offset, int count)
        {
            BytesWritten += count;
            inner.Write(buffer, offset, count);
        }

        public override async Task WriteAsync(byte[] buffer, int offset, int count, CancellationToken cancellationToken)
        {
            BytesWritten += count;
            await inner.WriteAsync(buffer.AsMemory(offset, count), cancellationToken);
        }

        public override async ValueTask WriteAsync(ReadOnlyMemory<byte> buffer, CancellationToken cancellationToken = default)
        {
            BytesWritten += buffer.Length;
            await inner.WriteAsync(buffer, cancellationToken);
        }
    }
}
