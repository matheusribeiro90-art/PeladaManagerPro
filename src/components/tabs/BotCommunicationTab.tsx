import React, { useState } from 'react';
import {
  Bot,
  CalendarClock,
  Copy,
  KeyRound,
  Link2,
  MessageSquare,
  PowerOff,
  QrCode,
  RefreshCw,
  Send,
  ShieldAlert,
  UtensilsCrossed,
} from 'lucide-react';
import { usePelada } from '../../context/PeladaContext';
import { auth, DEFAULT_BOT_URL } from '../../services/firebase';
import {
  generateDebtListText,
  generateRenewalListText,
  generateWeeklyListText,
} from '../../services/whatsappFormatter';

interface BotGroupItem {
  id: string;
  name?: string;
  subject?: string;
}

export const BotCommunicationTab: React.FC = () => {
  const { currentPelada, peladaPlayers, isDemoMode, isVolley, updatePelada, notify } = usePelada();

  const [botUrl, setBotUrl] = useState(
    () => localStorage.getItem('pelada_bot_url') || DEFAULT_BOT_URL
  );
  const [botKey, setBotKey] = useState(() => localStorage.getItem('pelada_bot_key') || '');
  const [botStatus, setBotStatus] = useState<'disconnected' | 'loading' | 'qr' | 'connected'>(
    'disconnected'
  );
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [groups, setGroups] = useState<BotGroupItem[]>([]);
  const [fetchingGroups, setFetchingGroups] = useState(false);

  const [customMsg, setCustomMsg] = useState('');
  const [isSending, setIsSending] = useState(false);

  if (!currentPelada) return null;

  const accentBtn = isVolley
    ? 'bg-blue-700 hover:bg-blue-800 text-white'
    : 'bg-emerald-700 hover:bg-emerald-800 text-white';

  const saveBotCredentials = (nextUrl: string, nextKey: string) => {
    setBotUrl(nextUrl);
    setBotKey(nextKey);
    localStorage.setItem('pelada_bot_url', nextUrl.trim().replace(/\/$/, ''));
    localStorage.setItem('pelada_bot_key', nextKey.trim());
  };

  const cleanUrl = botUrl.trim().replace(/\/$/, '');

  const buildBotHeaders = async (includeJson = false): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {};
    if (includeJson) headers['Content-Type'] = 'application/json';
    if (botKey.trim()) headers['x-api-key'] = botKey.trim();
    if (auth.currentUser) {
      try {
        const idToken = await auth.currentUser.getIdToken();
        if (idToken) headers['Authorization'] = `Bearer ${idToken}`;
      } catch {
        // Fallback to x-api-key if token fetch fails
      }
    }
    return headers;
  };

  const handleConnectBot = async () => {
    if (isDemoMode) {
      notify('No Modo Demo o bot não dispara mensagens reais. Entre com sua conta para conectar.', 'info');
      return;
    }
    setBotStatus('loading');
    try {
      const headers = await buildBotHeaders();
      const res = await fetch(`${cleanUrl}/api/bot/connect/${currentPelada.id}`, {
        method: 'POST',
        headers,
      });
      const data = await res.json();
      if (data.status === 'qr') {
        setQrCode(data.qrUrl);
        setBotStatus('qr');
        notify('Escaneie o QR Code no WhatsApp para parear.', 'info');
      } else if (data.status === 'connected') {
        setBotStatus('connected');
        setQrCode(null);
        notify('Bot conectado ao WhatsApp!');
        await fetchGroups();
      } else {
        throw new Error(data.mensagem || 'Falha na conexão');
      }
    } catch {
      setBotStatus('disconnected');
      notify('Não foi possível conectar ao servidor do Bot. Verifique URL e autenticação.', 'error');
    }
  };

  const fetchGroups = async () => {
    setFetchingGroups(true);
    try {
      const headers = await buildBotHeaders();
      const res = await fetch(`${cleanUrl}/api/bot/groups/${currentPelada.id}`, {
        headers,
      });
      const data = await res.json();
      if (Array.isArray(data.groups)) {
        setGroups(data.groups);
      }
    } catch {
      notify('Erro ao buscar grupos do WhatsApp.', 'error');
    } finally {
      setFetchingGroups(false);
    }
  };

  const handleDisconnectBot = async () => {
    setBotStatus('loading');
    try {
      const headers = await buildBotHeaders();
      await fetch(`${cleanUrl}/api/bot/disconnect/${currentPelada.id}`, {
        method: 'POST',
        headers,
      });
    } catch {
      // ignore network error on disconnect
    }
    setBotStatus('disconnected');
    setQrCode(null);
    setGroups([]);
    notify('Sessão do Bot desconectada.', 'info');
  };

  const handleSendViaBot = async () => {
    if (isDemoMode) {
      notify('Envio pelo Bot bloqueado no Modo Demo para sua segurança.', 'info');
      return;
    }
    if (!currentPelada.whatsappJid) {
      notify('Selecione um grupo de destino do WhatsApp primeiro.', 'error');
      return;
    }
    if (!customMsg.trim()) {
      notify('Gere ou escreva uma mensagem antes de enviar.', 'error');
      return;
    }

    setIsSending(true);
    try {
      const headers = await buildBotHeaders(true);
      const res = await fetch(`${cleanUrl}/api/bot/send/${currentPelada.id}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          text: customMsg,
          groupId: currentPelada.whatsappJid,
        }),
      });
      if (res.ok) {
        notify('Mensagem enviada para o grupo via Bot!');
      } else {
        notify('Falha ao enviar. Verifique se o Bot está conectado.', 'error');
      }
    } catch {
      notify('Erro de rede ao falar com o Bot.', 'error');
    } finally {
      setIsSending(false);
    }
  };

  const handleGenerateWeekly = () => {
    setCustomMsg(generateWeeklyListText(currentPelada, peladaPlayers));
    notify('Lista semanal gerada!');
  };

  const handleGenerateRenewal = () => {
    setCustomMsg(generateRenewalListText(currentPelada, peladaPlayers));
    notify('Lista de renovação gerada!');
  };

  const handleGenerateDebts = () => {
    const txt = generateDebtListText(currentPelada, peladaPlayers);
    if (!txt) {
      notify('Nenhuma pendência financeira encontrada!', 'info');
      return;
    }
    setCustomMsg(txt);
    notify('Lista de cobranças gerada!');
  };

  const handleCopy = async () => {
    if (!customMsg.trim()) return;
    await navigator.clipboard.writeText(customMsg);
    notify('Mensagem copiada para a área de transferência!');
  };

  const handleEventChange = async (field: string, value: string | number | boolean) => {
    const nextEvent = { ...(currentPelada.event || {}), [field]: value };
    await updatePelada(currentPelada.id, { event: nextEvent });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: Message Composer & Generators */}
      <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Gerador de Listas e Avisos
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Gere textos formatados para WhatsApp e copie ou dispare direto pelo Bot.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={handleGenerateWeekly}
            className="min-h-[44px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            Lista Semanal
          </button>
          <button
            type="button"
            onClick={handleGenerateRenewal}
            className="min-h-[44px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            Renovação Mensal
          </button>
          <button
            type="button"
            onClick={handleGenerateDebts}
            className="min-h-[44px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            Cobrar Devedores
          </button>
        </div>

        <textarea
          rows={13}
          value={customMsg}
          onChange={(e) => setCustomMsg(e.target.value)}
          placeholder="Escolha um modelo acima ou digite uma mensagem personalizada para o grupo..."
          className="w-full p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-800 font-mono leading-relaxed focus:outline-none focus:bg-white focus:border-blue-600"
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!customMsg.trim()}
            className="min-h-[46px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-40 whitespace-nowrap"
          >
            <Copy size={16} />
            <span>Copiar texto</span>
          </button>

          <a
            href={
              customMsg.trim()
                ? `https://wa.me/?text=${encodeURIComponent(customMsg)}`
                : undefined
            }
            target="_blank"
            rel="noreferrer"
            onClick={(e) => {
              if (!customMsg.trim()) e.preventDefault();
            }}
            className={`min-h-[46px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap ${
              !customMsg.trim() ? 'opacity-40 pointer-events-none' : ''
            }`}
          >
            <MessageSquare size={16} />
            <span>Abrir no WhatsApp</span>
          </a>

          <button
            type="button"
            onClick={handleSendViaBot}
            disabled={isSending || !customMsg.trim()}
            className={`min-h-[46px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-40 whitespace-nowrap ${accentBtn}`}
          >
            <Send size={16} />
            <span>{isSending ? 'Enviando...' : 'Disparar via Bot'}</span>
          </button>
        </div>

        {/* Evento / Churrasco Extra */}
        <div className="pt-5 border-t border-slate-100 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <UtensilsCrossed size={16} className="text-amber-600" />
              <span className="font-semibold text-sm text-slate-900">
                Evento Extra / Churrasco na Lista
              </span>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(currentPelada.event?.isActive)}
                onChange={(e) => handleEventChange('isActive', e.target.checked)}
                className="w-4 h-4 accent-blue-700"
              />
              <span>Ativo</span>
            </label>
          </div>

          {currentPelada.event?.isActive && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <input
                type="text"
                placeholder="Nome (Churrasco)"
                value={currentPelada.event?.name || ''}
                onChange={(e) => handleEventChange('name', e.target.value)}
                className="col-span-2 min-h-[42px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-900"
              />
              <input
                type="text"
                placeholder="Data (ex: 26/12)"
                value={currentPelada.event?.date || ''}
                onChange={(e) => handleEventChange('date', e.target.value)}
                className="col-span-2 min-h-[42px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900"
              />
              <input
                type="number"
                placeholder="Mensalista R$"
                value={currentPelada.event?.feeMen ?? ''}
                onChange={(e) => handleEventChange('feeMen', Number(e.target.value))}
                className="col-span-2 min-h-[42px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900"
              />
              <input
                type="number"
                placeholder="Avulso R$"
                value={currentPelada.event?.feeAv ?? ''}
                onChange={(e) => handleEventChange('feeAv', Number(e.target.value))}
                className="col-span-2 min-h-[42px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900"
              />
            </div>
          )}
        </div>
      </section>

      {/* Right Column: Bot Multi-Session & Schedule */}
      <section className="lg:col-span-5 space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center shrink-0">
                <Bot size={20} />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Conexão bot-volei
                </h3>
                <p className="text-xs text-slate-500">
                  {botStatus === 'connected'
                    ? 'Sessão conectada ao WhatsApp'
                    : botStatus === 'qr'
                    ? 'Aguardando leitura do QR Code'
                    : botStatus === 'loading'
                    ? 'Comunicando com o servidor...'
                    : 'Desconectado'}
                </p>
              </div>
            </div>
          </div>

          {/* Local credential fields (never hardcoded in bundle!) */}
          <div className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 mb-1">
                <Link2 size={13} className="text-slate-400" />
                <span>URL do servidor (Render)</span>
              </label>
              <input
                type="url"
                value={botUrl}
                onChange={(e) => saveBotCredentials(e.target.value, botKey)}
                placeholder="https://bot-volei-ifyu.onrender.com"
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 mb-1">
                <KeyRound size={13} className="text-slate-400" />
                <span>Chave da API (opcional — apenas para servidor legado)</span>
              </label>
              <input
                type="password"
                value={botKey}
                onChange={(e) => saveBotCredentials(botUrl, e.target.value)}
                placeholder="Deixe vazio se o bot já valida token Firebase"
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800"
              />
            </div>

            <div className="flex items-start gap-2 text-[11px] text-emerald-900 bg-emerald-50 border border-emerald-100 rounded-xl p-3 leading-relaxed">
              <ShieldAlert size={15} className="shrink-0 mt-0.5 text-emerald-700" />
              <span>
                O app já envia automaticamente o <strong>token do seu login Firebase</strong> para o bot. A chave acima só é necessária enquanto o seu servidor no Render ainda exigir <code>x-api-key</code>.
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {botStatus !== 'connected' ? (
              <button
                type="button"
                onClick={handleConnectBot}
                disabled={botStatus === 'loading'}
                className={`flex-1 min-h-[46px] px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 ${accentBtn}`}
              >
                <QrCode size={16} />
                <span>{botStatus === 'loading' ? 'Conectando...' : 'Conectar / Gerar QR'}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={fetchGroups}
                  disabled={fetchingGroups}
                  className="flex-1 min-h-[44px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <RefreshCw size={14} className={fetchingGroups ? 'animate-spin' : ''} />
                  <span>Atualizar grupos</span>
                </button>
                <button
                  type="button"
                  onClick={handleDisconnectBot}
                  className="min-h-[44px] px-3 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <PowerOff size={14} />
                  <span>Desconectar</span>
                </button>
              </>
            )}
          </div>

          {botStatus === 'qr' && qrCode && (
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-center space-y-2">
              <img
                src={qrCode}
                alt="QR Code para pareamento do WhatsApp"
                className="w-52 h-52 mx-auto rounded-xl bg-white p-2 border border-slate-200"
              />
              <p className="text-xs text-slate-600">
                Abra o WhatsApp &gt; Aparelhos conectados &gt; Conectar aparelho.
              </p>
            </div>
          )}

          {groups.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Grupo de destino no WhatsApp
              </label>
              <select
                value={currentPelada.whatsappJid || ''}
                onChange={(e) => updatePelada(currentPelada.id, { whatsappJid: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800"
              >
                <option value="">Selecione um grupo...</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name || g.subject || g.id}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Automatic Cron Schedule */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <CalendarClock size={18} className="text-slate-600" />
            <h3 className="font-display text-base font-bold text-slate-900">
              Agendamento Automático
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Horário
              </label>
              <input
                type="time"
                value={currentPelada.botSendTime || '12:00'}
                onChange={(e) => updatePelada(currentPelada.id, { botSendTime: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono font-semibold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Lista semanal
              </label>
              <select
                value={currentPelada.botDaysWeekly ?? 2}
                onChange={(e) =>
                  updatePelada(currentPelada.id, { botDaysWeekly: Number(e.target.value) })
                }
                className="w-full min-h-[44px] px-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900"
              >
                <option value={0}>No dia do jogo</option>
                <option value={1}>1 dia antes</option>
                <option value={2}>2 dias antes</option>
                <option value={3}>3 dias antes</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Renovação
              </label>
              <select
                value={currentPelada.botDaysRenewal ?? 4}
                onChange={(e) =>
                  updatePelada(currentPelada.id, { botDaysRenewal: Number(e.target.value) })
                }
                className="w-full min-h-[44px] px-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900"
              >
                <option value={2}>2 dias antes</option>
                <option value={3}>3 dias antes</option>
                <option value={4}>4 dias antes</option>
                <option value={5}>5 dias antes</option>
              </select>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
