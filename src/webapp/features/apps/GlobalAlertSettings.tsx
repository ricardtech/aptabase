import { Button } from "@components/Button";
import { api } from "@fns/api";
import { IconCheck, IconWorld } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertFormFields, type AlertSettingsData } from "./AlertFormFields";

const emptySettings: AlertSettingsData = {
  appId: "global",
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
};

export function GlobalAlertSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingWhatsGo, setTestingWhatsGo] = useState(false);
  const [testingTelegram, setTestingTelegram] = useState(false);
  const [formData, setFormData] = useState<AlertSettingsData>(emptySettings);

  useEffect(() => {
    let cancelled = false;
    api
      .get<AlertSettingsData>(`/alerts/global`)
      .then((data) => {
        if (!cancelled) setFormData({ ...emptySettings, ...data });
      })
      .catch(() => {
        if (!cancelled) toast.error("Não foi possível carregar as configurações globais de alerta.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put<{ success: boolean; message: string }>(`/alerts/global`, formData);
      toast.success(res?.message || "Configurações globais salvas com sucesso!");
    } catch (err) {
      toast.error((err instanceof Error ? err.message : "") || "Falha ao salvar as configurações globais.");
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
      const res = await api.post<{ success: boolean; message: string }>(`/alerts/global/test-whatsgo`, formData);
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
      const res = await api.post<{ success: boolean; message: string }>(`/alerts/global/test-telegram`, formData);
      toast.success(res.message || "Mensagem enviada com sucesso!");
    } catch (err) {
      toast.error((err instanceof Error ? err.message : "") || "Falha ao enviar mensagem pelo Telegram.");
    } finally {
      setTestingTelegram(false);
    }
  };

  if (loading) {
    return <div className="text-sm text-muted-foreground p-4">Carregando configurações globais...</div>;
  }

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-2xl mt-4">
      <div className="border rounded-lg p-5 bg-card shadow-sm flex items-start gap-2">
        <div className="p-2 rounded-md bg-primary/10 text-primary">
          <IconWorld className="h-5 w-5" />
        </div>
        <div>
          <h3 className="font-semibold text-base">Configuração única para toda a plataforma</h3>
          <p className="text-xs text-muted-foreground mt-1">
            Estes canais e gatilhos valem para todos os aplicativos. Cada aplicativo pode desativar a herança e definir
            uma configuração própria em “Alertas e Notificações”.
          </p>
        </div>
      </div>

      <AlertFormFields
        value={formData}
        onChange={setFormData}
        onTestWhatsGo={handleTestWhatsGo}
        onTestTelegram={handleTestTelegram}
        testingWhatsGo={testingWhatsGo}
        testingTelegram={testingTelegram}
      />

      <div className="flex justify-end">
        <Button type="submit" loading={saving}>
          <IconCheck className="h-4 w-4 mr-1.5" /> Salvar Configuração Global
        </Button>
      </div>
    </form>
  );
}
