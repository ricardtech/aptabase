import { api } from "@fns/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconActivity, IconPlus, IconTrash } from "@tabler/icons-react";
import { useState } from "react";

type Monitor = {
  id: number;
  name: string;
  kind: string;
  target: string;
  threshold: number;
  intervalSeconds: number;
  enabled: boolean;
  lastStatus?: string | null;
  lastCheckedAt?: string | null;
  alertWhatsGo: boolean;
  alertTelegram: boolean;
};

/**
 * Monitores — escopo enxuto (v2.9.2):
 * Checagem de endpoints HTTP e alertas por limite de uso.
 * Notificações usam as credenciais globais (Alertas Globais).
 */
export function MonitorSettings() {
  const queryClient = useQueryClient();
  const [nome, setNome] = useState("");
  const [url, setUrl] = useState("");

  const { data: monitores = [], isLoading } = useQuery<Monitor[]>({
    queryKey: ["monitores"],
    queryFn: () => api.get<Monitor[]>("/monitors"),
    staleTime: 30_000,
  });

  const criar = useMutation({
    mutationFn: () =>
      api.post("/monitors", {
        name: nome,
        kind: "http",
        target: url,
        threshold: 0,
        intervalSeconds: 300,
        enabled: true,
        alertWhatsGo: true,
        alertTelegram: true,
      }),
    onSuccess: () => {
      setNome("");
      setUrl("");
      queryClient.invalidateQueries({ queryKey: ["monitores"] });
    },
  });

  const remover = useMutation({
    mutationFn: (id: number) => api.delete(`/monitors/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["monitores"] }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-base font-semibold flex items-center gap-2">
          <IconActivity size={18} className="text-primary" />
          Monitores de Endpoints
        </h3>
        <p className="text-sm text-muted-foreground mt-1">
          Verifique se seus sites e APIs estão respondendo. Em caso de falha, o sistema avisa pelo WhatsApp e Telegram usando as credenciais globais.
        </p>
      </div>

      <form
        className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-border bg-card p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (nome.trim() && url.trim()) criar.mutate();
        }}
      >
        <input
          className="rounded-lg border border-input bg-background px-3 py-2 text-sm"
          placeholder="Nome (ex.: CDN Proxy)"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
        />
        <input
          className="rounded-lg border border-input bg-background px-3 py-2 text-sm"
          placeholder="https://exemplo.com/health"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          disabled={criar.isPending || !nome.trim() || !url.trim()}
        >
          <IconPlus size={16} />
          Adicionar monitor
        </button>
      </form>

      <div className="space-y-2">
        {isLoading && <p className="text-sm text-muted-foreground">Carregando...</p>}
        {!isLoading && monitores.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhum monitor cadastrado.</p>
        )}
        {monitores.map((m) => (
          <div
            key={m.id}
            className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card px-4 py-3"
          >
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">{m.name}</p>
              <p className="text-xs text-muted-foreground truncate">{m.target}</p>
            </div>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                m.lastStatus === "ok"
                  ? "bg-success/15 text-success"
                  : m.lastStatus === "falha"
                    ? "bg-destructive/15 text-destructive"
                    : "bg-muted text-muted-foreground"
              }`}
            >
              {m.lastStatus === "ok" ? "Online" : m.lastStatus === "falha" ? "Falha" : "Aguardando"}
            </span>
            <button
              type="button"
              onClick={() => remover.mutate(m.id)}
              className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              aria-label="Remover monitor"
            >
              <IconTrash size={16} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
