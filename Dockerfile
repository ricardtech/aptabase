# Server Build
FROM --platform=$BUILDPLATFORM mcr.microsoft.com/dotnet/sdk:10.0 AS server
WORKDIR /work/src

COPY ./src/Aptabase.csproj /work/src

ARG TARGETARCH
RUN dotnet restore "./Aptabase.csproj" -a $TARGETARCH
RUN apt-get update && apt-get install -y krb5-user libgssapi-krb5-2 && rm -rf /var/lib/apt/lists/*

COPY ./etc/clickhouse /work/etc/clickhouse
COPY ./etc/geoip /work/etc/geoip
COPY ./src /work/src

RUN dotnet publish "Aptabase.csproj" -a $TARGETARCH -c Release -o /work/publish /p:UseAppHost=false

# WebApp Build
FROM --platform=$BUILDPLATFORM oven/bun:1.4.2-alpine AS webapp
WORKDIR /work

COPY ./src/package.json ./src/bun.lock* ./
RUN bun install

COPY ./src ./
RUN bun run build

# Final
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app

ENV TZ=America/Sao_Paulo
ENV DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=false

COPY --from=server /work/publish .
COPY --from=webapp /work/wwwroot ./wwwroot
COPY LICENSE .

ENTRYPOINT ["dotnet", "Aptabase.dll"]
