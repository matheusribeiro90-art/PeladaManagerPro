import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Lock,
  RotateCcw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { usePelada } from '../../context/PeladaContext';
import {
  computeRoundStandings,
  DEFAULT_MVP_POINTS,
  fetchPublicPeladaForVoting,
  formatMvpCloseDeadline,
  getLocalVotedMarker,
  getMvpAwardTitle,
  getOrCreateDeviceId,
  isMvpRoundClosed,
  setLocalVotedMarker,
  submitPublicMvpVote,
} from '../../services/mvpVoting';
import type { MvpParticipant, MvpVoteEntry, MvpVoteRound, Pelada } from '../../types/pelada';

interface PublicMvpVotePageProps {
  peladaId: number;
  roundId: number;
  onExit: () => void;
}

export const PublicMvpVotePage: React.FC<PublicMvpVotePageProps> = ({
  peladaId,
  roundId,
  onExit,
}) => {
  const { peladas, isDemoMode, updatePelada } = usePelada();

  const [pelada, setPelada] = useState<Pelada | null>(null);
  const [round, setRound] = useState<MvpVoteRound | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [selectedVoter, setSelectedVoter] = useState<MvpParticipant | null>(null);
  const [podium, setPodium] = useState<[number | null, number | null, number | null]>([
    null,
    null,
    null,
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [justVoted, setJustVoted] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const deviceId = useMemo(() => getOrCreateDeviceId(), []);
  const [localLockName, setLocalLockName] = useState<string | null>(() =>
    getLocalVotedMarker(roundId)
  );

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setLoadError('');
      try {
        // First check local context (handles Demo Mode seamlessly!)
        const localPelada = peladas.find((p) => Number(p.id) === Number(peladaId));
        if (localPelada) {
          const foundRound = (localPelada.mvpRounds || []).find(
            (r) => Number(r.id) === Number(roundId)
          );
          if (active) {
            setPelada(localPelada);
            setRound(foundRound || null);
            if (!foundRound) setLoadError('Rodada de votação não encontrada.');
          }
          return;
        }

        // Otherwise load publicly from Firestore without requiring login
        const remotePelada = await fetchPublicPeladaForVoting(peladaId);
        if (!active) return;
        if (!remotePelada) {
          setLoadError('Grupo ou votação não encontrado.');
          return;
        }
        const foundRound = (remotePelada.mvpRounds || []).find(
          (r) => Number(r.id) === Number(roundId)
        );
        setPelada(remotePelada);
        setRound(foundRound || null);
        if (!foundRound) setLoadError('Rodada de votação não encontrada.');
      } catch {
        if (active) {
          setLoadError(
            'Não foi possível carregar a votação. Verifique sua conexão com a internet.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [peladaId, roundId, peladas]);

  const votes = round?.votes || [];
  const votedVoterIds = useMemo(() => new Set(votes.map((v) => Number(v.voterId))), [votes]);
  const deviceAlreadyVotedServer = useMemo(
    () => votes.some((v) => v.deviceId === deviceId),
    [votes, deviceId]
  );

  const isDeviceLocked = Boolean(localLockName || deviceAlreadyVotedServer);
  const availableVoters = useMemo(
    () => (round?.eligibleVoters || []).filter((v) => !votedVoterIds.has(Number(v.id))),
    [round, votedVoterIds]
  );

  const selectableCandidates = useMemo(() => {
    if (!round || !selectedVoter) return [];
    // Everyone who played today (including avulsos), excluding the voter themselves!
    return round.candidates.filter((c) => Number(c.id) !== Number(selectedVoter.id));
  }, [round, selectedVoter]);

  const pts = round?.pointsConfig || DEFAULT_MVP_POINTS;
  const isSingleMode = round?.voteMode === 'single';
  const awardTitle = getMvpAwardTitle(pelada?.sport);
  const sportEmoji = pelada?.sport === 'futebol' ? '⚽' : '🏐';

  const handleTapCandidate = (candidateId: number) => {
    setSubmitError('');
    if (isSingleMode) {
      setPodium((prev) => (prev[0] === candidateId ? [null, null, null] : [candidateId, null, null]));
      return;
    }
    // If already in podium, remove them from their slot
    const existingSlot = podium.findIndex((id) => id === candidateId);
    if (existingSlot !== -1) {
      const next: [number | null, number | null, number | null] = [...podium];
      next[existingSlot] = null;
      setPodium(next);
      return;
    }
    // Otherwise fill the first empty slot (1st -> 2nd -> 3rd)
    const emptySlot = podium.findIndex((id) => id === null);
    if (emptySlot === -1) return;
    const next: [number | null, number | null, number | null] = [...podium];
    next[emptySlot] = candidateId;
    setPodium(next);
  };

  const clearSlot = (slotIdx: 0 | 1 | 2) => {
    const next: [number | null, number | null, number | null] = [...podium];
    next[slotIdx] = null;
    setPodium(next);
  };

  const handleConfirmVote = async () => {
    if (!pelada || !round || !selectedVoter) return;
    if (isSingleMode) {
      if (podium[0] === null) {
        setSubmitError('Escolha 1 jogador antes de confirmar.');
        return;
      }
    } else if (podium[0] === null || podium[1] === null || podium[2] === null) {
      setSubmitError('Escolha o 1º, 2º e 3º lugar antes de confirmar.');
      return;
    }

    setSubmitting(true);
    setSubmitError('');

    const entry: MvpVoteEntry = {
      voterId: Number(selectedVoter.id),
      voterName: selectedVoter.name,
      firstId: podium[0],
      secondId: isSingleMode ? null : podium[1],
      thirdId: isSingleMode ? null : podium[2],
      deviceId,
      createdAt: Date.now(),
    };

    try {
      if (isDemoMode && peladas.some((p) => Number(p.id) === Number(peladaId))) {
        const rounds = [...(pelada.mvpRounds || [])];
        const idx = rounds.findIndex((r) => Number(r.id) === Number(roundId));
        if (idx !== -1) {
          if (isMvpRoundClosed(rounds[idx])) {
            setSubmitError('O prazo desta votação já terminou e ela foi encerrada automaticamente.');
            setNow(Date.now());
            return;
          }
          const updatedRound: MvpVoteRound = {
            ...rounds[idx],
            votes: [...(rounds[idx].votes || []), entry],
          };
          rounds[idx] = updatedRound;
          await updatePelada(pelada.id, { mvpRounds: rounds });
          setRound(updatedRound);
          setLocalVotedMarker(roundId, entry.voterName);
          setLocalLockName(entry.voterName);
          setJustVoted(true);
        }
        return;
      }

      const result = await submitPublicMvpVote(peladaId, roundId, entry);
      if (!result.ok) {
        setSubmitError(result.reason);
        if (result.reason.includes('celular')) {
          setLocalLockName(entry.voterName);
        }
        return;
      }

      setRound(result.updatedRound);
      setLocalLockName(entry.voterName);
      setJustVoted(true);
    } finally {
      setSubmitting(false);
    }
  };

  const getCandidateName = (id: number | null) => {
    if (id === null || !round) return '';
    return round.candidates.find((c) => Number(c.id) === id)?.name || '';
  };

  const isRoundClosed = Boolean(round && isMvpRoundClosed(round, now));
  const closeDeadlineText =
    round && !isRoundClosed ? formatMvpCloseDeadline(round.closesAt, now) : null;

  const closedStandings = useMemo(
    () => (round && isRoundClosed ? computeRoundStandings(round) : []),
    [round, isRoundClosed]
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-xl mx-auto px-4 h-15 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xl leading-none select-none">{sportEmoji}</span>
            <span className="font-display text-sm sm:text-base font-bold text-slate-900 truncate">
              {pelada?.name || 'Pelada Manager'}
            </span>
          </div>
          <button
            type="button"
            onClick={onExit}
            className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 inline-flex items-center gap-1.5 shrink-0"
          >
            <ArrowLeft size={15} />
            <span>Abrir App</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-xl w-full mx-auto px-4 py-6 pb-16 space-y-5">
        {loading ? (
          <div className="bg-white rounded-3xl border border-slate-200/80 p-10 text-center space-y-3">
            <span className="text-3xl block animate-bounce">🏆</span>
            <p className="text-sm font-semibold text-slate-600">Carregando votação...</p>
          </div>
        ) : loadError || !pelada || !round ? (
          <div className="bg-white rounded-3xl border border-slate-200/80 p-8 text-center space-y-3">
            <span className="text-3xl block">😕</span>
            <h1 className="font-display text-xl font-bold text-slate-900">
              Votação indisponível
            </h1>
            <p className="text-sm text-slate-500">{loadError}</p>
            <button
              type="button"
              onClick={onExit}
              className="mt-2 min-h-[44px] px-5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold"
            >
              Ir para o Pelada Manager
            </button>
          </div>
        ) : (
          <>
            {/* Hero Banner */}
            <section className="bg-slate-900 text-white rounded-3xl p-5 sm:p-6 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-amber-300">
                  🏆 Votação Oficial · {round.date}
                </span>
                <span className="font-mono text-xs text-slate-300 tabular-nums">
                  {votes.length}/{round.eligibleVoters.length} votos
                </span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                {awardTitle}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {isSingleMode ? (
                  <>
                    Voto Único · Cada voto vale <strong>{pts.first} {pts.first === 1 ? 'pt' : 'pts'}</strong>
                  </>
                ) : (
                  <>
                    🥇 1º = <strong>{pts.first} pts</strong> · 🥈 2º = <strong>{pts.second} pts</strong> · 🥉 3º = <strong>{pts.third} pts</strong>
                  </>
                )}
              </p>
              {closeDeadlineText && (
                <p className="text-xs text-amber-300/95 font-medium inline-flex items-center gap-1.5 pt-0.5">
                  <Clock size={13} className="shrink-0" />
                  <span>{closeDeadlineText}</span>
                </p>
              )}
            </section>

            {/* STATE A: Round Closed (manually or automatically by deadline) — Show Official Podium */}
            {isRoundClosed ? (
              <section className="bg-white rounded-3xl border border-slate-200/80 p-6 space-y-5">
                <div className="text-center space-y-1">
                  <span className="text-3xl block">🏆</span>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Votação Encerrada!
                  </h2>
                  <p className="text-xs text-slate-500">
                    Resultado oficial com {votes.length} {votes.length === 1 ? 'voto' : 'votos'}
                  </p>
                </div>

                {closedStandings.length === 0 ? (
                  <p className="text-sm text-slate-500 text-center py-4">
                    Nenhum voto foi registrado nesta rodada.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {closedStandings.map((row, idx) => {
                      const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}º`;
                      return (
                        <div
                          key={row.playerId}
                          className="py-3 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-7 text-center text-lg font-bold shrink-0">
                              {medal}
                            </span>
                            <div className="min-w-0">
                              <p className="font-bold text-sm text-slate-900 truncate">
                                {row.name}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {row.firsts}× 1º · {row.seconds}× 2º · {row.thirds}× 3º
                              </p>
                            </div>
                          </div>
                          <span className="font-mono tabular-nums text-base font-extrabold text-blue-700 shrink-0">
                            {row.points} pts
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            ) : justVoted || isDeviceLocked ? (
              /* STATE B: Already Voted on This Device */
              <section className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                  {justVoted ? <CheckCircle2 size={30} /> : <Lock size={28} />}
                </div>
                <div className="space-y-1.5">
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    {justVoted ? 'Voto registrado com sucesso! 🎉' : 'Este celular já votou!'}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed max-w-sm mx-auto">
                    {justVoted
                      ? 'Obrigado por participar! Assim que o organizador encerrar a votação, o pódio será divulgado no grupo.'
                      : 'Para manter a votação justa e sem panelinha, cada aparelho pode votar apenas 1 vez por pelada.'}
                  </p>
                </div>

                {justVoted && podium[0] && (
                  <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 text-left space-y-2 max-w-xs mx-auto">
                    <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                      {isSingleMode ? 'Seu Voto' : 'Seu Pódio'}
                    </p>
                    {isSingleMode ? (
                      <p className="text-sm font-semibold text-slate-900">
                        🏆 {getCandidateName(podium[0])}{' '}
                        <span className="text-slate-400">({pts.first} pts)</span>
                      </p>
                    ) : (
                      <>
                        <p className="text-sm font-semibold text-slate-900">
                          🥇 {getCandidateName(podium[0])}{' '}
                          <span className="text-slate-400">({pts.first} pts)</span>
                        </p>
                        {podium[1] && (
                          <p className="text-sm font-semibold text-slate-900">
                            🥈 {getCandidateName(podium[1])}{' '}
                            <span className="text-slate-400">({pts.second} pts)</span>
                          </p>
                        )}
                        {podium[2] && (
                          <p className="text-sm font-semibold text-slate-900">
                            🥉 {getCandidateName(podium[2])}{' '}
                            <span className="text-slate-400">({pts.third} pts)</span>
                          </p>
                        )}
                      </>
                    )}
                  </div>
                )}

                <div className="pt-2 flex items-center justify-center gap-1.5 text-xs text-slate-400">
                  <ShieldCheck size={14} />
                  <span>Dispositivo bloqueado para esta rodada</span>
                </div>
              </section>
            ) : !selectedVoter ? (
              /* STEP 1: Identify Mensalista Voter */
              <section className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4">
                <div>
                  <div className="flex items-center gap-2 text-blue-700 text-xs font-bold mb-1">
                    <UserCheck size={15} />
                    <span>Passo 1 de 2 · Apenas Mensalistas</span>
                  </div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
                    Quem é você?
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Toque no seu nome para votar. Quem já votou sai automaticamente desta lista.
                  </p>
                </div>

                {availableVoters.length === 0 ? (
                  <div className="p-6 text-center bg-slate-50 rounded-2xl text-sm text-slate-600">
                    Todos os mensalistas já votaram! Aguarde o organizador encerrar a votação.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {availableVoters.map((voter) => (
                      <button
                        key={voter.id}
                        type="button"
                        onClick={() => {
                          setSelectedVoter(voter);
                          setPodium([null, null, null]);
                          setSubmitError('');
                        }}
                        className="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-400 text-left text-sm font-semibold text-slate-800 hover:text-blue-900 transition-colors truncate"
                      >
                        {voter.name}
                      </button>
                    ))}
                  </div>
                )}
              </section>
            ) : (
              /* STEP 2: Pick Top 3 Podium (everyone who played today, minus self) */
              <section className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-blue-700">
                      Passo 2 de 2 · Votando como {selectedVoter.name}
                    </p>
                    <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 mt-0.5">
                      {isSingleMode ? 'Escolha o melhor de hoje' : 'Escolha os 3 melhores de hoje'}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Todos que jogaram hoje (mensalistas e avulsos) podem receber votos.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedVoter(null);
                      setPodium([null, null, null]);
                    }}
                    className="min-h-[38px] px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                  >
                    <RotateCcw size={13} />
                    <span>Trocar</span>
                  </button>
                </div>

                {/* Interactive Selection Display */}
                {isSingleMode ? (
                  <button
                    type="button"
                    onClick={() => podium[0] !== null && clearSlot(0)}
                    className={`w-full p-4 rounded-2xl border text-center transition-all ${
                      podium[0] !== null
                        ? 'bg-blue-50 border-blue-400 text-slate-900'
                        : 'bg-slate-50 border-dashed border-slate-300 text-slate-400'
                    }`}
                  >
                    <span className="text-2xl block leading-none">🏆</span>
                    <span className="text-sm font-bold block mt-1.5">
                      {podium[0] !== null
                        ? `${getCandidateName(podium[0])} (+${pts.first} ${pts.first === 1 ? 'pt' : 'pts'})`
                        : 'Toque no jogador escolhido abaixo'}
                    </span>
                  </button>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { idx: 0 as const, medal: '🥇', label: '1º Lugar', pts: pts.first },
                        { idx: 1 as const, medal: '🥈', label: '2º Lugar', pts: pts.second },
                        { idx: 2 as const, medal: '🥉', label: '3º Lugar', pts: pts.third },
                      ]
                    ).map((slot) => {
                      const chosenId = podium[slot.idx];
                      const chosenName = getCandidateName(chosenId);
                      return (
                        <button
                          key={slot.idx}
                          type="button"
                          onClick={() => chosenId !== null && clearSlot(slot.idx)}
                          className={`p-3 rounded-2xl border text-center transition-all ${
                            chosenId !== null
                              ? 'bg-blue-50 border-blue-400 text-slate-900'
                              : 'bg-slate-50 border-dashed border-slate-300 text-slate-400'
                          }`}
                        >
                          <span className="text-xl block leading-none">{slot.medal}</span>
                          <span className="text-[10px] font-bold uppercase tracking-wide block mt-1 text-slate-500">
                            {slot.pts} pts
                          </span>
                          <span className="text-xs font-bold block mt-1 truncate">
                            {chosenName ? chosenName.split(' ')[0] : 'Toque abaixo'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Candidate Grid */}
                {selectableCandidates.length < (isSingleMode ? 1 : 3) ? (
                  <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-3">
                    {isSingleMode
                      ? 'É preciso ter pelo menos 1 outro jogador na pelada de hoje para votar.'
                      : 'É preciso ter pelo menos 3 outros jogadores na pelada de hoje para montar o Top 3.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {selectableCandidates.map((cand) => {
                      const slotIndex = podium.findIndex((id) => id === Number(cand.id));
                      const badge = isSingleMode
                        ? slotIndex === 0
                          ? '🏆 Escolhido'
                          : null
                        : slotIndex === 0
                        ? '🥇 1º'
                        : slotIndex === 1
                        ? '🥈 2º'
                        : slotIndex === 2
                        ? '🥉 3º'
                        : null;
                      return (
                        <button
                          key={cand.id}
                          type="button"
                          onClick={() => handleTapCandidate(Number(cand.id))}
                          className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                            badge
                              ? 'bg-slate-900 border-slate-900 text-white font-bold'
                              : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800 font-semibold'
                          }`}
                        >
                          <span className="text-sm truncate">{cand.name}</span>
                          {badge && (
                            <span className="text-[11px] font-bold shrink-0">{badge}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {submitError && (
                  <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                    {submitError}
                  </p>
                )}

                <button
                  type="button"
                  disabled={
                    submitting ||
                    (isSingleMode ? podium[0] === null : podium.some((id) => id === null))
                  }
                  onClick={handleConfirmVote}
                  className="w-full min-h-[52px] rounded-2xl bg-blue-700 hover:bg-blue-800 text-white font-bold text-sm transition-colors disabled:opacity-45"
                >
                  {submitting ? 'Registrando voto...' : 'Confirmar Meu Voto 🏆'}
                </button>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
};
