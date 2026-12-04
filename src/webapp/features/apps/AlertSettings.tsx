import { Button } from "@components/Button";
import { Switch } from "@components/Switch";
import type { Application } from "@features/apps";
import { api } from "@fns/api";
import { IconCheck, IconWorld } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertFormFields, type AlertSettingsData } from "./AlertFormFields";

type Props = {
  app: Application;
};

export function AlertSettings({ app }: Props) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingWhatsGo, setTestingWhatsGo] = useState(false);
  const [testingTelegram, setTestingTelegram] = useState(false);

  const [formData, setFormData] = useState<AlertSettingsData>({
    appId: app.id,
    whatsGoUrl: "",
    whatsGoInstance: "default",
    whatsGoToken: "",
    whatsGoPhone: "",
    whatsGoEnabled: false,
    telegramBotToken: "",
    telegramChatId: "",
    telegramEnabled: false,
    notifyCriticalErrors: true,
    notifyDailySummary: true,
    useGlobal: true,
  });

  useEffect(() => {
    let cancelled = false;
    api
      .get<AlertSettingsData>(`/apps/${app.id}/alerts`)
      .then((data) => {
        if (cancelled) return;
        setFormData((prev) => ({ ...prev, ...data, appId: app.id }));
      })
      .catch(() => {
        if (!cancelled) toast.error("Não foi possível carregar as configurações de alerta.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [app.id]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put<{ success: boolean; message: string }>(`/apps/${app.id}/alerts`, formData);
      toast.success(res?.message || "Configurações de alerta salvas com sucesso!");
    } catch (err) {
      toast.error((err instanceof Error ? err.message : "") || "Falha ao salvar as configurações de alerta.");
    } finally {
      setSaving(false);
    }
  };

  const handleTestWhatsGo = async () => {
    if (!formData.whatsGoUrl || !formData.whatsGoPhone) {
      toast.error("Preencha a URL da API e o Telefone de destino para testar o WhatsGo.");
      return;
    }
    setTestingWhatsGo(true);
    try {
      const res = await api.post<{ success: boolean; message: string }>(
        `/apps/${app.id}/alerts/test-whatsgo`,
        formData,
      );
      toast.success(res.message || "Mensagem enviada com sucesso!");
    } catch (err) {
      toast.error((err instanceof Error ? err.message : "") || "Falha ao enviar mensagem pelo WhatsGo.");
    } finally {
      setTestingWhatsGo(false);
    }
  };

  const handleTestTelegram = async () => {
    if (!formData.telegramBotToken || !formData.telegramChatId) {
      toast.error("Preencha o Token do Bot e o Chat ID para testar o Telegram.");
      return;
    }
    setTestingTelegram(true);
    try {
      const res = await api.post<{ success: boolean; message: string }>(
        `/apps/${app.id}/alerts/test-telegram`,
        formData,
      );
      toast.success(res.message || "Mensagem enviada com sucesso!");
    } catch (err) {
      toast.error((err instanceof Error ? err.message : "") || "Falha ao enviar mensagem pelo Telegram.");
    } finally {
      setTestingTelegram(false);
    }
  };

  if (loading) {
    return <div className="text-sm text-muted-foreground p-4">Carregando configurações...</div>;
  }

  const useGlobal = formData.useGlobal ?? true;

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-2xl mt-4">
      <div className="border rounded-lg p-5 bg-card shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-md bg-primary/10 text-primary">
              <IconWorld className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-semibold text-base">Usar configuração global</h3>
              <p className="text-xs text-muted-foreground">
                Uma única configuração em “Alertas Globais” vale para todos os aplicativos.
              </p>
            </div>
          </div>
          <Switch
            checked={useGlobal}
            onCheckedChange={(checked) => setFormData((prev) => ({ ...prev, useGlobal: checked }))}
          />
        </div>

        {useGlobal && (
          <p className="text-xs text-muted-foreground border-t pt-3">
            Este aplicativo herda canais e gatilhos da configuração global. Desative a opção acima para definir canais
            exclusivos para ele.
          </p>
        )}
      </div>

      {!useGlobal && (
        <AlertFormFields
          value={formData}
          onChange={setFormData}
          onTestWhatsGo={handleTestWhatsGo}
          onTestTelegram={handleTestTelegram}
          testingWhatsGo={testingWhatsGo}
          testingTelegram={testingTelegram}
        />
      )}

      <div className="flex justify-end">
        <Button type="submit" loading={saving}>
          <IconCheck className="h-4 w-4 mr-1.5" /> Salvar Configurações de Alertas
        </Button>
      </div>
    </form>
  );
}
