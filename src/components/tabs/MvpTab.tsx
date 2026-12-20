import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Lock,
  MessageSquare,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import { usePelada } from '../../context/PeladaContext';
import { auth, DEFAULT_BOT_URL } from '../../services/firebase';
import {
  buildMvpShareMessage,
  buildMvpVoteUrl,
  buildRoundResultWhatsAppText,
  computeRoundStandings,
  computeSeasonMvpStandings,
  createMvpRoundFromPlayers,
  DEFAULT_MVP_POINTS,
  formatMvpCloseDeadline,
  getMvpAwardTitle,
  isMvpRoundClosed,
} from '../../services/mvpVoting';
import type { MvpVoteRound } from '../../types/pelada';

export const MvpTab: React.FC = () => {
  const {
    currentPelada,
    peladaPlayers,
    isAdmin,
    isDemoMode,
    isVolley,
    updatePelada,
    notify,
    askConfirm,
  } = usePelada();

  const [sendingBot, setSendingBot] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  if (!currentPelada) return null;

  const accentBtn = isVolley
    ? 'bg-blue-700 hover:bg-blue-800 text-white'
    : 'bg-emerald-700 hover:bg-emerald-800 text-white';

  const rounds = currentPelada.mvpRounds || [];
  const openRound = rounds.find((r) => !isMvpRoundClosed(r, now)) || null;
  const closedRounds = rounds.filter((r) => isMvpRoundClosed(r, now));
  const awardTitle = getMvpAwardTitle(currentPelada.sport);
  const voteMode = currentPelada.mvpVoteMode || 'top3';
  const autoCloseHours = Number(currentPelada.mvpAutoCloseHours || 0);
  const pts = currentPelada.mvpPointsConfig || DEFAULT_MVP_POINTS;

  const seasonStandings = useMemo(() => computeSeasonMvpStandings(rounds), [rounds, now]);

  const handleOpenManualRound = async () => {
    const minNeeded = voteMode === 'single' ? 2 : 4;
    const presentIds = peladaPlayers.filter((p) => p.playingToday).map((p) => p.id);
    const candidateIds = presentIds.length >= minNeeded ? presentIds : peladaPlayers.map((p) => p.id);

    if (candidateIds.length < minNeeded) {
      notify(
        `É necessário ter pelo menos ${minNeeded} jogadores cadastrados para abrir esta votação.`,
        'error'
      );
      return;
    }

    const mensalistasCount = peladaPlayers.filter((p) => p.type === 'mensalista').length;
    if (mensalistasCount === 0) {
      notify('Cadastre pelo menos 1 mensalista para poder votar.', 'error');
      return;
    }

    const newRound = createMvpRoundFromPlayers(currentPelada, peladaPlayers, candidateIds);
    await updatePelada(currentPelada.id, {
      mvpRounds: [newRound, ...rounds],
    });
    notify('Rodada de votação aberta! Compartilhe o link com os mensalistas.');
  };

  const handleCloseRound = (round: MvpVoteRound) => {
    askConfirm({
      title: 'Encerrar votação agora?',
      message: `Com ${round.votes.length} voto(s) registrado(s), encerrar a votação trava novos votos e revela o pódio oficial da rodada.`,
      confirmLabel: 'Encerrar e Revelar',
      onConfirm: async () => {
        const nextRounds = rounds.map((r) =>
          r.id === round.id ? { ...r, status: 'closed' as const } : r
        );
        await updatePelada(currentPelada.id, { mvpRounds: nextRounds });
        notify('Votação encerrada! Pódio oficial liberado 🏆');
      },
    });
  };

  const handleDeleteRound = (round: MvpVoteRound) => {
    askConfirm({
      title: 'Excluir esta rodada de votação?',
      message: `Remover os votos e pontos da rodada de ${round.date}?`,
      confirmLabel: 'Excluir',
      danger: true,
      onConfirm: async () => {
        await updatePelada(currentPelada.id, {
          mvpRounds: rounds.filter((r) => r.id !== round.id),
        });
        notify('Rodada removida.', 'info');
      },
    });
  };

  const handleCopyVoteLink = async (round: MvpVoteRound) => {
    const url = buildMvpVoteUrl(currentPelada.id, round.id);
    const msg = buildMvpShareMessage(currentPelada, round, url);
    await navigator.clipboard.writeText(msg);
    notify('Mensagem com link de votação copiada!');
  };

  const handleSendViaBot = async (round: MvpVoteRound) => {
    if (isDemoMode) {
      notify('Envio pelo Bot bloqueado no Modo Demo.', 'info');
      return;
    }
    if (!currentPelada.whatsappJid) {
      notify('Configure o grupo do WhatsApp na aba Bot primeiro.', 'error');
      return;
    }
    setSendingBot(true);
    try {
      const botUrl = (localStorage.getItem('pelada_bot_url') || DEFAULT_BOT_URL).replace(/\/$/, '');
      const botKey = (localStorage.getItem('pelada_bot_key') || '').trim();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (botKey) headers['x-api-key'] = botKey;
      if (auth.currentUser) {
        try {
          const token = await auth.currentUser.getIdToken();
          if (token) headers['Authorization'] = `Bearer ${token}`;
        } catch {
          // ignore
        }
      }
      const url = buildMvpVoteUrl(currentPelada.id, round.id);
      const text = buildMvpShareMessage(currentPelada, round, url);
      const res = await fetch(`${botUrl}/api/bot/send/${currentPelada.id}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ text, groupId: currentPelada.whatsappJid }),
      });
      if (res.ok) {
        notify('Link de votação disparado no grupo via Bot! 🏆');
      } else {
        notify('Falha ao enviar pelo Bot. Verifique se está conectado.', 'error');
      }
    } catch {
      notify('Erro de rede ao falar com o Bot.', 'error');
    } finally {
      setSendingBot(false);
    }
  };

  const handleCopyRoundResult = async (round: MvpVoteRound) => {
    const text = buildRoundResultWhatsAppText(currentPelada, round);
    if (!text) return;
    await navigator.clipboard.writeText(text);
    notify('Resultado da rodada copiado para o WhatsApp!');
  };

  const handleCopySeasonRanking = async () => {
    if (seasonStandings.length === 0) return;
    const medals = ['🥇', '🥈', '🥉'];
    const lines = [
      `🏆 *Ranking Geral: ${awardTitle}*`,
      `*${currentPelada.name}*`,
      ``,
    ];
    seasonStandings.slice(0, 15).forEach((row, idx) => {
      const prefix = idx < 3 ? medals[idx] : `${idx + 1}º`;
      const titles = row.roundWins ? ` · ${row.roundWins}× Craque` : '';
      lines.push(`${prefix} *${row.name}* — ${row.points} pts${titles}`);
    });
    await navigator.clipboard.writeText(lines.join('\n'));
    notify('Ranking geral de pontos copiado!');
  };

  const openRoundUrl = openRound ? buildMvpVoteUrl(currentPelada.id, openRound.id) : '';
  const openRoundShareMsg = openRound
    ? buildMvpShareMessage(currentPelada, openRound, openRoundUrl)
    : '';
  const openRoundVotedSet = useMemo(
    () => new Set((openRound?.votes || []).map((v) => Number(v.voterId))),
    [openRound]
  );
  const pendingVoters = useMemo(
    () => (openRound?.eligibleVoters || []).filter((v) => !openRoundVotedSet.has(Number(v.id))),
    [openRound, openRoundVotedSet]
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="bg-slate-900 text-white rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xl leading-none">🏆</span>
            <h2 className="font-display text-lg sm:text-xl font-extrabold tracking-tight">
              {awardTitle}
            </h2>
          </div>
          <p className="text-xs text-slate-300 mt-1">
            {voteMode === 'single'
              ? `Voto Único (1 jogador) · ${pts.first} ${pts.first === 1 ? 'pt' : 'pts'} por voto`
              : `Pontuação paralela Top 3: 🥇 ${pts.first} pts · 🥈 ${pts.second} pts · 🥉 ${pts.third} pts`}
            {' · '}
            {autoCloseHours > 0 ? `Fecha automático em ${autoCloseHours}h` : 'Fechamento manual'}
          </p>
        </div>

        {isAdmin && !openRound && (
          <button
            type="button"
            onClick={handleOpenManualRound}
            className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${accentBtn}`}
          >
            <Plus size={17} />
            <span>Abrir Votação Agora</span>
          </button>
        )}
      </section>

      {/* ACTIVE OPEN ROUND CARD */}
      {openRound && (
        <section className="bg-white rounded-2xl border-2 border-blue-200 p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-blue-700">
                Votação aberta · Pelada de {openRound.date}
              </p>
              <h3 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                {openRound.votes.length} de {openRound.eligibleVoters.length} mensalistas votaram
              </h3>
              {openRound.closesAt ? (
                <p className="text-xs text-amber-700 font-semibold mt-1 inline-flex items-center gap-1.5">
                  <Clock size={13} className="shrink-0" />
                  <span>{formatMvpCloseDeadline(openRound.closesAt, now)}</span>
                </p>
              ) : (
                <p className="text-xs text-slate-500 mt-1">
                  Fechamento manual — encerre quando quiser
                </p>
              )}
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => handleCloseRound(openRound)}
                className="min-h-[40px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Lock size={14} />
                <span>Encerrar e Revelar Pódio</span>
              </button>
            )}
          </div>

          {/* Link Preview + Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleCopyVoteLink(openRound)}
              className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Copy size={15} />
              <span>Copiar Link</span>
            </button>

            <a
              href={`https://wa.me/?text=${encodeURIComponent(openRoundShareMsg)}`}
              target="_blank"
              rel="noreferrer"
              className="min-h-[44px] px-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <MessageSquare size={15} />
              <span>Mandar no WhatsApp</span>
            </a>

            {isAdmin && currentPelada.whatsappJid && (
              <button
                type="button"
                onClick={() => handleSendViaBot(openRound)}
                disabled={sendingBot}
                className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 ${accentBtn}`}
              >
                <Send size={14} />
                <span>{sendingBot ? 'Enviando...' : 'Disparar via Bot'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                window.location.hash = `#votar/${currentPelada.id}/${openRound.id}`;
              }}
              className="min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <ExternalLink size={14} />
              <span>Abrir Votação</span>
            </button>
          </div>

          {/* Pending voters list */}
          {pendingVoters.length > 0 ? (
            <div className="pt-3 border-t border-slate-100">
              <p className="text-[11px] font-semibold text-slate-500 mb-1.5">
                Ainda faltam votar ({pendingVoters.length}):
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {pendingVoters.map((v) => v.name.split(' ')[0]).join(', ')}
              </p>
            </div>
          ) : (
            <div className="pt-3 border-t border-slate-100 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 size={15} />
              <span>Todos os mensalistas já votaram! Já pode encerrar para revelar o pódio.</span>
            </div>
          )}
        </section>
      )}

      {/* SEASON PARALLEL POINTS LEADERBOARD */}
      <section className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              Ranking de Pontos ({awardTitle})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Pontuação acumulada de todas as rodadas votadas
            </p>
          </div>
          {seasonStandings.length > 0 && (
            <button
              type="button"
              onClick={handleCopySeasonRanking}
              className="min-h-[40px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              <Copy size={14} />
              <span>Copiar</span>
            </button>
          )}
        </div>

        {seasonStandings.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <span className="text-3xl block">🏆</span>
            <p className="font-semibold text-slate-900">Nenhum ponto computado ainda</p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
              Ao encerrar uma pelada na aba <strong>Times</strong>, o link de votação será gerado
              automaticamente — ou toque em <strong>Abrir Votação Agora</strong> acima para testar!
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {seasonStandings.map((row, idx) => {
              const rankLabel =
                idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}º`;
              return (
                <div
                  key={row.playerId}
                  className="px-5 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 text-center text-base font-bold text-slate-600 shrink-0">
                      {rankLabel}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-sm text-slate-900 truncate">{row.name}</p>
                        {(row.roundWins || 0) > 0 && (
                          <span className="text-[11px] font-bold text-amber-700 shrink-0">
                            🏆 ×{row.roundWins}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                        🥇 {row.firsts} · 🥈 {row.seconds} · 🥉 {row.thirds}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="font-mono tabular-nums text-base font-extrabold text-slate-900">
                      {row.points} <span className="text-xs font-semibold text-slate-500">pts</span>
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* PAST CLOSED ROUNDS */}
      {closedRounds.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-display text-sm font-bold text-slate-700 px-1">
            Rodadas Encerradas ({closedRounds.length})
          </h3>
          <div className="space-y-3">
            {closedRounds.map((round) => {
              const standings = computeRoundStandings(round);
              return (
                <div
                  key={round.id}
                  className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm text-slate-900">
                        Pelada de {round.date}
                      </p>
                      <p className="text-xs text-slate-500">
                        {round.votes.length} {round.votes.length === 1 ? 'voto' : 'votos'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopyRoundResult(round)}
                        className="min-h-[38px] px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Copy size={13} />
                        <span>Copiar Pódio</span>
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDeleteRound(round)}
                          aria-label="Excluir rodada"
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>

                  {standings.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {standings.slice(0, 3).map((s, idx) => (
                        <div
                          key={s.playerId}
                          className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2"
                        >
                          <span className="text-xs font-semibold text-slate-800 truncate">
                            {idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉'} {s.name}
                          </span>
                          <span className="font-mono text-xs font-bold text-slate-900 shrink-0">
                            {s.points} pts
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
