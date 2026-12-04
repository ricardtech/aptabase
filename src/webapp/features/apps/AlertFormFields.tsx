import { Button } from "@components/Button";
import { Switch } from "@components/Switch";
import { TextInput } from "@components/TextInput";
import { IconBrandTelegram, IconBrandWhatsapp, IconSend } from "@tabler/icons-react";

export type AlertSettingsData = {
  appId: string;
  whatsGoUrl?: string;
  whatsGoInstance?: string;
  whatsGoToken?: string;
  whatsGoPhone?: string;
  whatsGoEnabled: boolean;
  telegramBotToken?: string;
  telegramChatId?: string;
  telegramEnabled: boolean;
  notifyCriticalErrors: boolean;
  notifyDailySummary: boolean;
  useGlobal?: boolean;
};

type Props = {
  value: AlertSettingsData;
  onChange: (next: AlertSettingsData) => void;
  onTestWhatsGo: () => void;
  onTestTelegram: () => void;
  testingWhatsGo: boolean;
  testingTelegram: boolean;
};

export function AlertFormFields(props: Props) {
  const { value, onChange } = props;
  const update = (patch: Partial<AlertSettingsData>) => onChange({ ...value, ...patch });

  return (
    <>
      {/* WhatsGo Section */}
      <div className="border rounded-lg p-5 space-y-4 bg-card shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <IconBrandWhatsapp className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-semibold text-base">Notificações via WhatsGo (WhatsApp)</h3>
              <p className="text-xs text-muted-foreground">Envio direto de mensagens usando a API do WhatsGo</p>
            </div>
          </div>
          <Switch checked={value.whatsGoEnabled} onCheckedChange={(checked) => update({ whatsGoEnabled: checked })} />
        </div>

        {value.whatsGoEnabled && (
          <div className="space-y-3 pt-2">
            <TextInput
              id="whatsgo-url"
              label="URL da API WhatsGo"
              placeholder="https://api.whatsgo.seuservidor.com"
              value={value.whatsGoUrl}
              onChange={(e) => update({ whatsGoUrl: e.target.value })}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <TextInput
                id="whatsgo-instance"
                label="Instância"
                placeholder="default"
                value={value.whatsGoInstance}
                onChange={(e) => update({ whatsGoInstance: e.target.value })}
              />
              <TextInput
                id="whatsgo-token"
                label="API Token / Secret Key"
                type="password"
                placeholder="Chave de API do WhatsGo"
                value={value.whatsGoToken}
                onChange={(e) => update({ whatsGoToken: e.target.value })}
              />
            </div>
            <TextInput
              id="whatsgo-phone"
              label="Telefone de Destino (com DDI e DDD)"
              placeholder="5511999999999"
              value={value.whatsGoPhone}
              onChange={(e) => update({ whatsGoPhone: e.target.value })}
            />
            <div className="pt-1 flex justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={props.onTestWhatsGo}
                loading={props.testingWhatsGo}
              >
                <IconSend className="h-4 w-4 mr-1.5" /> Testar WhatsGo
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Telegram Section */}
      <div className="border rounded-lg p-5 space-y-4 bg-card shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-md bg-sky-500/10 text-sky-600 dark:text-sky-400">
              <IconBrandTelegram className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-semibold text-base">Notificações via Telegram Bot</h3>
              <p className="text-xs text-muted-foreground">Envio instantâneo para grupos ou conversas privadas</p>
            </div>
          </div>
          <Switch checked={value.telegramEnabled} onCheckedChange={(checked) => update({ telegramEnabled: checked })} />
        </div>

        {value.telegramEnabled && (
          <div className="space-y-3 pt-2">
            <TextInput
              id="telegram-token"
              label="Bot Token"
              type="password"
              placeholder="123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ"
              value={value.telegramBotToken}
              onChange={(e) => update({ telegramBotToken: e.target.value })}
            />
            <TextInput
              id="telegram-chat-id"
              label="Chat ID"
              placeholder="-100123456789 ou 987654321"
              value={value.telegramChatId}
              onChange={(e) => update({ telegramChatId: e.target.value })}
            />
            <div className="pt-1 flex justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={props.onTestTelegram}
                loading={props.testingTelegram}
              >
                <IconSend className="h-4 w-4 mr-1.5" /> Testar Telegram
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Trigger Options */}
      <div className="border rounded-lg p-5 space-y-4 bg-card shadow-sm">
        <h3 className="font-semibold text-base">Gatilhos de Notificação</h3>
        <div className="space-y-3">
          <div className="flex items-center justify-between text-sm">
            <div>
              <p className="font-medium">Erros Críticos em Tempo Real</p>
              <p className="text-xs text-muted-foreground">
                Dispara um alerta instantâneo quando ocorrerem falhas e exceções
              </p>
            </div>
            <Switch
              checked={value.notifyCriticalErrors}
              onCheckedChange={(checked) => update({ notifyCriticalErrors: checked })}
            />
          </div>
          <div className="border-t pt-3">
            <div className="flex items-center justify-between text-sm">
              <div>
                <p className="font-medium">Resumo Diário às 08:00</p>
                <p className="text-xs text-muted-foreground">
                  Envia métricas consolidadas e status do app todos os dias pela manhã
                </p>
              </div>
              <Switch
                checked={value.notifyDailySummary}
                onCheckedChange={(checked) => update({ notifyDailySummary: checked })}
              />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
