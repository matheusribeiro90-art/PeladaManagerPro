import React, { useEffect, useState } from 'react';
import {
  Bot,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Copy,
  KeyRound,
  Link2,
  MessageSquare,
  PowerOff,
  QrCode,
  RefreshCw,
  Save,
  Send,
  Settings2,
} from 'lucide-react';
import { usePelada } from '../../context/PeladaContext';
import { auth, DEFAULT_BOT_URL } from '../../services/firebase';
import { getNextDayOfWeek } from '../../types/pelada';
import {
  generateDebtListText,
  generateRenewalListText,
  generateWeeklyListText,
  normalizeEventDayMonth,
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
  const [showAdvancedBot, setShowAdvancedBot] = useState(false);

  const [customMsg, setCustomMsg] = useState('');
  const [isSending, setIsSending] = useState(false);

  // Pre-scheduled Event draft state
  const [evName, setEvName] = useState('');
  const [evDesc, setEvDesc] = useState('');
  const [evIsoDate, setEvIsoDate] = useState('');
  const [evHasFeeMen, setEvHasFeeMen] = useState(false);
  const [evFeeMen, setEvFeeMen] = useState('');
  const [evHasFeeAv, setEvHasFeeAv] = useState(false);
  const [evFeeAv, setEvFeeAv] = useState('');
  const [savingEvent, setSavingEvent] = useState(false);

  useEffect(() => {
    const ev = currentPelada?.event;
    setEvName(ev?.name || '');
    setEvDesc(ev?.description || '');
    if (ev?.isoDate) {
      setEvIsoDate(ev.isoDate);
    } else if (ev?.date) {
      const dm = normalizeEventDayMonth(ev.date);
      if (dm) {
        const [dd, mm] = dm.split('/');
        setEvIsoDate(`${new Date().getFullYear()}-${mm}-${dd}`);
      } else {
        setEvIsoDate('');
      }
    } else {
      setEvIsoDate('');
    }
    const hasMen = ev?.hasFeeMen !== undefined ? ev.hasFeeMen : Number(ev?.feeMen || 0) > 0;
    const hasAv = ev?.hasFeeAv !== undefined ? ev.hasFeeAv : Number(ev?.feeAv || 0) > 0;
    setEvHasFeeMen(hasMen);
    setEvFeeMen(ev?.feeMen !== undefined && ev.feeMen !== null ? String(ev.feeMen) : '');
    setEvHasFeeAv(hasAv);
    setEvFeeAv(ev?.feeAv !== undefined && ev.feeAv !== null ? String(ev.feeAv) : '');
  }, [currentPelada?.id, currentPelada?.event]);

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

  const nextGameDayMonth = getNextDayOfWeek(currentPelada.gameDay ?? 3);
  const draftDayMonth = normalizeEventDayMonth('', evIsoDate);
  const eventMatchesNextGame = Boolean(draftDayMonth && draftDayMonth === nextGameDayMonth);

  const handleToggleEventActive = async (checked: boolean) => {
    const nextEvent = { ...(currentPelada.event || {}), isActive: checked };
    await updatePelada(currentPelada.id, { event: nextEvent });
    notify(checked ? 'Agendamento de evento ativado.' : 'Evento desativado.', 'info');
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEvent(true);
    try {
      const formattedDM = normalizeEventDayMonth('', evIsoDate);
      await updatePelada(currentPelada.id, {
        event: {
          isActive: true,
          name: evName.trim() || 'Churrasco',
          description: evDesc.trim(),
          date: formattedDM,
          isoDate: evIsoDate,
          hasFeeMen: evHasFeeMen,
          feeMen: evHasFeeMen ? Number(evFeeMen || 0) : 0,
          hasFeeAv: evHasFeeAv,
          feeAv: evHasFeeAv ? Number(evFeeAv || 0) : 0,
        },
      });
      notify(
        formattedDM
          ? `Evento pré-agendado para ${formattedDM}!`
          : 'Evento salvo com sucesso!'
      );
    } finally {
      setSavingEvent(false);
    }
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

        {/* Evento / Churrasco Pré-Agendado */}
        <div className="pt-5 border-t border-slate-100 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="text-xl leading-none select-none" role="img" aria-label="Churrasco e evento">
                🍻
              </span>
              <div>
                <span className="font-semibold text-sm text-slate-900 block">
                  Agendamento de Evento / Churrasco
                </span>
                <span className="text-[11px] text-slate-500">
                  Entra automaticamente na lista semanal quando a data do jogo bater com o evento
                </span>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700 shrink-0 min-h-[36px] px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 transition-colors">
              <input
                type="checkbox"
                checked={Boolean(currentPelada.event?.isActive)}
                onChange={(e) => handleToggleEventActive(e.target.checked)}
                className="w-4 h-4 accent-blue-700"
              />
              <span>Ativo</span>
            </label>
          </div>

          {currentPelada.event?.isActive && (
            <form onSubmit={handleSaveEvent} className="space-y-3.5 bg-slate-50/80 border border-slate-200/80 rounded-2xl p-4">
              {/* Live Date Match Banner */}
              <div
                className={`flex items-start gap-2 rounded-xl px-3 py-2.5 text-xs leading-relaxed border ${
                  eventMatchesNextGame
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : draftDayMonth
                    ? 'bg-blue-50 border-blue-200 text-blue-900'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                {eventMatchesNextGame ? (
                  <CheckCircle2 size={15} className="text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <CalendarDays size={15} className="text-blue-600 shrink-0 mt-0.5" />
                )}
                <span>
                  {eventMatchesNextGame ? (
                    <>
                      A data bate com a próxima pelada (<strong>{nextGameDayMonth}</strong>) — o evento <strong>entrará automaticamente</strong> nesta lista!
                    </>
                  ) : draftDayMonth ? (
                    <>
                      Pré-agendado para <strong>{draftDayMonth}</strong>. A próxima lista é <strong>{nextGameDayMonth}</strong> (sem o evento); quando chegar a lista de <strong>{draftDayMonth}</strong>, ele entra sozinho.
                    </>
                  ) : (
                    <>
                      Escolha uma data abaixo para pré-agendar, ou deixe em branco para incluir na próxima lista (<strong>{nextGameDayMonth}</strong>).
                    </>
                  )}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nome do evento
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Churrasco Pós-Jogo"
                    value={evName}
                    onChange={(e) => setEvName(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-slate-200 text-sm font-medium text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Data do evento {draftDayMonth ? `(${draftDayMonth})` : ''}
                  </label>
                  <input
                    type="date"
                    value={evIsoDate}
                    onChange={(e) => setEvIsoDate(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-slate-200 text-sm font-mono text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Descrição / Observações do evento
                </label>
                <textarea
                  rows={2}
                  placeholder="Ex: Carne e acompanhamentos inclusos, cada um leva sua bebida."
                  value={evDesc}
                  onChange={(e) => setEvDesc(e.target.value)}
                  className="w-full p-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </div>

              {/* Optional Fees: Mensalista & Avulso */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2">
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span className="text-xs font-semibold text-slate-800">
                      Valor para Mensalista
                    </span>
                    <input
                      type="checkbox"
                      checked={evHasFeeMen}
                      onChange={(e) => setEvHasFeeMen(e.target.checked)}
                      className="w-4 h-4 accent-blue-700"
                    />
                  </label>
                  {evHasFeeMen ? (
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                        R$
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="0,00"
                        value={evFeeMen}
                        onChange={(e) => setEvFeeMen(e.target.value)}
                        className="w-full min-h-[42px] pl-9 pr-3 rounded-lg bg-slate-50 border border-slate-200 font-mono text-sm font-bold text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600"
                      />
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400 py-1.5">
                      Sem valor definido para mensalista
                    </p>
                  )}
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2">
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span className="text-xs font-semibold text-slate-800">
                      Valor para Avulso
                    </span>
                    <input
                      type="checkbox"
                      checked={evHasFeeAv}
                      onChange={(e) => setEvHasFeeAv(e.target.checked)}
                      className="w-4 h-4 accent-blue-700"
                    />
                  </label>
                  {evHasFeeAv ? (
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                        R$
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="0,00"
                        value={evFeeAv}
                        onChange={(e) => setEvFeeAv(e.target.value)}
                        className="w-full min-h-[42px] pl-9 pr-3 rounded-lg bg-slate-50 border border-slate-200 font-mono text-sm font-bold text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600"
                      />
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400 py-1.5">
                      Sem valor definido para avulso
                    </p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={savingEvent}
                className={`w-full min-h-[44px] rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 ${accentBtn}`}
              >
                <Save size={15} />
                <span>{savingEvent ? 'Salvando...' : 'Salvar Agendamento do Evento'}</span>
              </button>
            </form>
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
                  WhatsApp Automático
                </h3>
                <p className="text-xs text-slate-500">
                  {botStatus === 'connected'
                    ? 'Sessão conectada ao WhatsApp'
                    : botStatus === 'qr'
                    ? 'Aguardando leitura do QR Code'
                    : botStatus === 'loading'
                    ? 'Comunicando com o servidor...'
                    : 'Pronto para conectar com sua conta'}
                </p>
              </div>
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

          {/* Collapsible Advanced Server Settings */}
          <div className="pt-1 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowAdvancedBot((v) => !v)}
              className="w-full py-1.5 flex items-center justify-between text-xs font-medium text-slate-400 hover:text-slate-700 transition-colors"
            >
              <span className="inline-flex items-center gap-1.5">
                <Settings2 size={13} />
                <span>Configurações avançadas do servidor</span>
              </span>
              <ChevronDown
                size={14}
                className={`transition-transform ${showAdvancedBot ? 'rotate-180' : ''}`}
              />
            </button>

            {showAdvancedBot && (
              <div className="mt-2.5 space-y-3 pt-2">
                <div>
                  <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 mb-1">
                    <Link2 size={13} className="text-slate-400" />
                    <span>URL do servidor do Bot</span>
                  </label>
                  <input
                    type="url"
                    value={botUrl}
                    onChange={(e) => saveBotCredentials(e.target.value, botKey)}
                    placeholder="https://bot-volei-ifyu.onrender.com"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 mb-1">
                    <KeyRound size={13} className="text-slate-400" />
                    <span>Chave alternativa (deixe em branco)</span>
                  </label>
                  <input
                    type="password"
                    value={botKey}
                    onChange={(e) => saveBotCredentials(botUrl, e.target.value)}
                    placeholder="Não precisa preencher"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800"
                  />
                </div>
              </div>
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
