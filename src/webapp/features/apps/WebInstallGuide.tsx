import { IconCheck, IconCopy, IconCode } from "@tabler/icons-react";
import { useState } from "react";

/**
 * Guia de instalação Web no estilo Appwrite.
 * Gera o trecho de código HTML com a Chave do Aplicativo preenchida.
 * O endereço é telemetry.ricardtech.top (instância auto-hospedada).
 */
export function WebInstallGuide({ appKey, appName }: { appKey: string; appName: string }) {
  const [justCopied, setJustCopied] = useState(false);

  const host = "https://telemetry.ricardtech.top";
  const snippet = `<script defer src="${host}/latest.js"
  data-app-key="${appKey}"></script>`;

  const copy = () => {
    navigator.clipboard.writeText(snippet);
    setJustCopied(true);
    setTimeout(() => setJustCopied(false), 2000);
  };

  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <IconCode size={20} strokeWidth={1.9} />
          </span>
          <div>
            <h3 className="text-sm font-semibold">Análise Web</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Adicione este script no {"<head>"} de qualquer site para instrumentar{" "}
              <strong className="text-foreground/80">{appName}</strong>.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={copy}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium transition-colors hover:border-primary/40 hover:text-primary"
        >
          {justCopied ? <IconCheck size={14} /> : <IconCopy size={14} />}
          {justCopied ? "Copiado!" : "Copiar"}
        </button>
      </div>

      <pre className="mt-4 overflow-x-auto rounded-lg bg-muted p-4 text-xs leading-relaxed">
        <code>{snippet}</code>
      </pre>

      <p className="mt-3 text-[11px] text-muted-foreground">
        O script envia pageviews e eventos automaticamente para a sua instância, sem cookies e com
        retenção de 90 dias. Nenhuma configuração adicional é necessária.
      </p>
    </div>
  );
}
