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
  const snippet = `<!-- Aptabase Web Analytics (auto-hospedado) -->
<script>
(function () {
  var CHAVE = '${appKey}';
  var HOST = '${host}';
  var sessao = sessionStorage.getItem('aptabase_sid') || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));
  sessionStorage.setItem('aptabase_sid', sessao);
  var inicio = Date.now();
  var ultimaPagina = '';

  function obterUtm() {
    var q = new URLSearchParams(window.location.search);
    return {
      origem: q.get('utm_source') || '',
      meio: q.get('utm_medium') || '',
      campanha: q.get('utm_campaign') || ''
    };
  }

  function enviar(nome, props, keepAlive) {
    fetch(HOST + '/api/v0/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'App-Key': CHAVE },
      credentials: 'omit',
      keepalive: !!keepAlive,
      body: JSON.stringify({
        timestamp: new Date().toISOString(),
        sessionId: sessao,
        eventName: nome,
        systemProps: { osName: 'Web', sdkVersion: 'aptabase-web@ricardtech' },
        props: props || {}
      })
    }).catch(function () {});
  }

  function registrarPageView() {
    var pagina = window.location.pathname + window.location.search;
    if (pagina === ultimaPagina) return;
    ultimaPagina = pagina;
    var utm = obterUtm();
    enviar('page_view', {
      'Referrer': document.referrer || '',
      'Página': window.location.pathname,
      'Hostname': window.location.hostname,
      'Título': document.title || '',
      'Resolução': window.screen.width + 'x' + window.screen.height,
      'Origem': utm.origem,
      'Meio': utm.meio,
      'Campanha': utm.campanha
    });
  }

  registrarPageView();
  window.addEventListener('popstate', registrarPageView);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      enviar('page_exit', {
        'Página': window.location.pathname,
        'Hostname': window.location.hostname,
        'Tempo na página (s)': Math.max(1, Math.round((Date.now() - inicio) / 1000))
      }, true);
    }
  });
  window.aptabaseTrack = function (nome, props) { enviar(nome, props, false); };
})();
</script>`;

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
