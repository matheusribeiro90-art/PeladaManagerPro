import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Flag,
  Maximize2,
  Minimize2,
  Minus,
  RotateCcw,
  Trophy,
  X,
} from 'lucide-react';
import type { TeamPlayerSlot } from '../../types/pelada';

type ScoreRule = 'free' | '15_win2' | '15_direct' | '21_win2' | '25_win2';

export interface ScoreboardPlayerStatsDelta {
  [playerId: string]: {
    name: string;
    goals: number;
    assists: number;
  };
}

interface GoalEventRecord {
  side: 1 | 2;
  scorerId?: number | string;
  scorerName?: string;
  assistId?: number | string;
  assistName?: string;
}

const RULE_OPTIONS: Array<{ id: ScoreRule; label: string; target?: number; winByTwo?: boolean }> = [
  { id: '15_win2', label: '15 pts (vai a 2)', target: 15, winByTwo: true },
  { id: '15_direct', label: '15 direto', target: 15, winByTwo: false },
  { id: '25_win2', label: '25 pts (vai a 2)', target: 25, winByTwo: true },
  { id: '21_win2', label: '21 pts (vai a 2)', target: 21, winByTwo: true },
  { id: 'free', label: 'Placar livre' },
];

interface FullscreenScoreboardProps {
  open: boolean;
  isVolley: boolean;
  team1Idx: number;
  team2Idx: number;
  team1Name?: string;
  team2Name?: string;
  team1Players: TeamPlayerSlot[];
  team2Players: TeamPlayerSlot[];
  onCloseWithoutSaving: () => void;
  onFinishMatch: (
    winnerIdx: number | null,
    finalScore: { s1: number; s2: number },
    playerStatsDelta?: ScoreboardPlayerStatsDelta
  ) => void;
}

export const FullscreenScoreboard: React.FC<FullscreenScoreboardProps> = ({
  open,
  isVolley,
  team1Idx,
  team2Idx,
  team1Name,
  team2Name,
  team1Players,
  team2Players,
  onCloseWithoutSaving,
  onFinishMatch,
}) => {
  const [score1, setScore1] = useState(0);
  const [score2, setScore2] = useState(0);
  const [swappedSides, setSwappedSides] = useState(false);
  const [rule, setRule] = useState<ScoreRule>(isVolley ? '15_win2' : 'free');
  const [showFinishConfirm, setShowFinishConfirm] = useState(false);
  const [isLandscapeFullscreen, setIsLandscapeFullscreen] = useState(false);

  // Football goal/assist tracking
  const [askGoalAuthor, setAskGoalAuthor] = useState(!isVolley);
  const [goalEvents, setGoalEvents] = useState<GoalEventRecord[]>([]);
  const [pendingGoalSide, setPendingGoalSide] = useState<1 | 2 | null>(null);
  const [pickedScorerId, setPickedScorerId] = useState<number | string | null>(null);
  const [pickedAssistId, setPickedAssistId] = useState<number | string | null>(null);

  const label1 = (team1Name || '').trim() || `Time ${team1Idx + 1}`;
  const label2 = (team2Name || '').trim() || `Time ${team2Idx + 1}`;

  // Reset scores whenever a new match opens
  useEffect(() => {
    if (open) {
      setScore1(0);
      setScore2(0);
      setSwappedSides(false);
      setShowFinishConfirm(false);
      setRule(isVolley ? '15_win2' : 'free');
      setAskGoalAuthor(!isVolley);
      setGoalEvents([]);
      setPendingGoalSide(null);
      setPickedScorerId(null);
      setPickedAssistId(null);
    }
  }, [open, team1Idx, team2Idx, isVolley]);

  // Keep phone screen awake while scoreboard is open (Wake Lock API)
  useEffect(() => {
    if (!open) return;
    let wakeLock: { release: () => Promise<void> } | null = null;

    const requestLock = async () => {
      try {
        const nav = navigator as unknown as {
          wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
        };
        if (nav.wakeLock) {
          wakeLock = await nav.wakeLock.request('screen');
        }
      } catch {
        // Ignore if unsupported or blocked by iframe policy
      }
    };

    requestLock();
    return () => {
      if (wakeLock) {
        wakeLock.release().catch(() => {});
      }
    };
  }, [open]);

  // Track browser fullscreen state & release orientation lock on close
  useEffect(() => {
    const handleFsChange = () => {
      setIsLandscapeFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
    };
  }, []);

  useEffect(() => {
    if (!open) {
      try {
        const orientationApi = screen.orientation as unknown as { unlock?: () => void };
        orientationApi?.unlock?.();
        if (document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => {});
        }
      } catch {
        // Ignore if unsupported
      }
      setIsLandscapeFullscreen(false);
    }
  }, [open]);

  const toggleLandscapeFullscreen = async () => {
    const orientationApi = screen.orientation as unknown as {
      lock?: (orientation: string) => Promise<void>;
      unlock?: () => void;
    };

    if (document.fullscreenElement) {
      try {
        orientationApi?.unlock?.();
        await document.exitFullscreen?.();
      } catch {
        // Ignore
      }
      setIsLandscapeFullscreen(false);
      return;
    }

    try {
      await document.documentElement.requestFullscreen?.();
      setIsLandscapeFullscreen(true);
      try {
        await orientationApi?.lock?.('landscape');
      } catch {
        // Ignore if browser restricts orientation lock
      }
    } catch {
      try {
        await orientationApi?.lock?.('landscape');
      } catch {
        // Device rotates naturally via OS auto-rotate
      }
    }
  };

  if (!open) return null;

  const firstNames = (slots: TeamPlayerSlot[]) =>
    slots
      .filter((p) => !p.isGhost)
      .map((p) => String(p.name || '').trim().split(/\s+/)[0])
      .join(', ');

  const handleScoreIncrement = (side: 1 | 2) => {
    if (side === 1) setScore1((s) => s + 1);
    else setScore2((s) => s + 1);

    if (!isVolley && askGoalAuthor) {
      setPendingGoalSide(side);
      setPickedScorerId(null);
      setPickedAssistId(null);
    }
  };

  const handleScoreDecrement = (side: 1 | 2) => {
    if (side === 1) setScore1((s) => Math.max(0, s - 1));
    else setScore2((s) => Math.max(0, s - 1));

    if (!isVolley) {
      setGoalEvents((prev) => {
        for (let i = prev.length - 1; i >= 0; i--) {
          if (prev[i].side === side) {
            return [...prev.slice(0, i), ...prev.slice(i + 1)];
          }
        }
        return prev;
      });
    }
  };

  const pendingTeamPlayers = (
    pendingGoalSide === 1 ? team1Players : pendingGoalSide === 2 ? team2Players : []
  ).filter((p) => !p.isGhost);

  const confirmGoalAuthor = () => {
    if (pendingGoalSide && (pickedScorerId !== null || pickedAssistId !== null)) {
      const scorer = pendingTeamPlayers.find((p) => p.id === pickedScorerId);
      const assister = pendingTeamPlayers.find((p) => p.id === pickedAssistId);
      setGoalEvents((prev) => [
        ...prev,
        {
          side: pendingGoalSide,
          scorerId: scorer?.id,
          scorerName: scorer?.name,
          assistId: assister?.id,
          assistName: assister?.name,
        },
      ]);
    }
    setPendingGoalSide(null);
    setPickedScorerId(null);
    setPickedAssistId(null);
  };

  const buildPlayerStatsDelta = (): ScoreboardPlayerStatsDelta | undefined => {
    if (isVolley || goalEvents.length === 0) return undefined;
    const delta: ScoreboardPlayerStatsDelta = {};
    goalEvents.forEach((ev) => {
      if (ev.scorerId !== undefined && ev.scorerName) {
        const key = String(ev.scorerId);
        if (!delta[key]) delta[key] = { name: ev.scorerName, goals: 0, assists: 0 };
        delta[key].goals += 1;
      }
      if (ev.assistId !== undefined && ev.assistName) {
        const key = String(ev.assistId);
        if (!delta[key]) delta[key] = { name: ev.assistName, goals: 0, assists: 0 };
        delta[key].assists += 1;
      }
    });
    return Object.keys(delta).length > 0 ? delta : undefined;
  };

  const currentRuleObj = RULE_OPTIONS.find((r) => r.id === rule);

  const getStatusForSide = (myScore: number, oppScore: number): string | null => {
    if (!currentRuleObj?.target) return null;
    const t = currentRuleObj.target;
    const winByTwo = Boolean(currentRuleObj.winByTwo);

    const hasWon = winByTwo
      ? myScore >= t && myScore - oppScore >= 2
      : myScore >= t && myScore > oppScore;

    if (hasWon) return 'Set alcançado';

    const isSetPoint = winByTwo
      ? myScore >= t - 1 && myScore >= oppScore && myScore + 1 - oppScore >= 2
      : myScore === t - 1 && myScore >= oppScore;

    if (isSetPoint) return 'Set Point';
    return null;
  };

  const status1 = getStatusForSide(score1, score2);
  const status2 = getStatusForSide(score2, score1);

  const leftSide = swappedSides
    ? {
        teamIdx: team2Idx,
        label: label2,
        names: firstNames(team2Players),
        score: score2,
        status: status2,
        inc: () => handleScoreIncrement(2),
        dec: () => handleScoreDecrement(2),
        bgClass: 'bg-rose-700 active:bg-rose-800',
      }
    : {
        teamIdx: team1Idx,
        label: label1,
        names: firstNames(team1Players),
        score: score1,
        status: status1,
        inc: () => handleScoreIncrement(1),
        dec: () => handleScoreDecrement(1),
        bgClass: 'bg-blue-700 active:bg-blue-800',
      };

  const rightSide = swappedSides
    ? {
        teamIdx: team1Idx,
        label: label1,
        names: firstNames(team1Players),
        score: score1,
        status: status1,
        inc: () => handleScoreIncrement(1),
        dec: () => handleScoreDecrement(1),
        bgClass: 'bg-blue-700 active:bg-blue-800',
      }
    : {
        teamIdx: team2Idx,
        label: label2,
        names: firstNames(team2Players),
        score: score2,
        status: status2,
        inc: () => handleScoreIncrement(2),
        dec: () => handleScoreDecrement(2),
        bgClass: 'bg-rose-700 active:bg-rose-800',
      };

  const leadingWinnerIdx =
    score1 > score2 ? team1Idx : score2 > score1 ? team2Idx : null;
  const leadingWinnerName =
    leadingWinnerIdx === team1Idx ? label1 : leadingWinnerIdx === team2Idx ? label2 : '';

  const finishWithWinner = (winnerIdx: number | null) => {
    onFinishMatch(winnerIdx, { s1: score1, s2: score2 }, buildPlayerStatsDelta());
  };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950 text-white flex flex-col select-none pt-safe pb-safe">
      {/* Compact Top Control Bar */}
      <div className="px-3 py-2 landscape:py-1.5 flex items-center justify-between gap-2 bg-slate-950 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <select
            value={rule}
            onChange={(e) => setRule(e.target.value as ScoreRule)}
            aria-label="Regra de pontuação"
            className="min-h-[38px] px-2.5 rounded-xl bg-slate-900 border border-white/15 text-xs font-semibold text-white focus:outline-none focus:border-blue-400"
          >
            {RULE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>

          {!isVolley && (
            <button
              type="button"
              onClick={() => setAskGoalAuthor((v) => !v)}
              title="Perguntar quem fez o gol e deu assistência ao marcar +1"
              className={`min-h-[38px] px-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 border transition-colors whitespace-nowrap ${
                askGoalAuthor
                  ? 'bg-emerald-600/30 border-emerald-400/50 text-emerald-200'
                  : 'bg-white/10 border-transparent text-white/65'
              }`}
            >
              <span>⚽</span>
              <span className="hidden sm:inline landscape:inline">
                {askGoalAuthor ? 'Gols/Assist: ON' : 'Gols/Assist: OFF'}
              </span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleLandscapeFullscreen}
            title={isLandscapeFullscreen ? 'Sair da tela cheia' : 'Tela cheia / Deitar placar'}
            aria-label={isLandscapeFullscreen ? 'Sair da tela cheia' : 'Tela cheia / Deitar placar'}
            className="min-h-[38px] px-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            {isLandscapeFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            <span className="hidden sm:inline landscape:inline">
              {isLandscapeFullscreen ? 'Sair' : 'Tela cheia'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSwappedSides((v) => !v)}
            title="Inverter lados da quadra"
            aria-label="Inverter lados da quadra"
            className="min-h-[38px] px-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <ArrowLeftRight size={15} />
            <span className="hidden sm:inline landscape:inline">Inverter</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setScore1(0);
              setScore2(0);
              setGoalEvents([]);
            }}
            title="Zerar placar"
            aria-label="Zerar placar"
            className="min-h-[38px] px-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <RotateCcw size={15} />
            <span className="hidden sm:inline landscape:inline">Zerar</span>
          </button>

          <button
            type="button"
            onClick={onCloseWithoutSaving}
            title="Sair sem salvar"
            aria-label="Sair sem salvar"
            className="min-h-[38px] min-w-[38px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Giant Tap-to-Score Panels (vertical on portrait phone, side-by-side on landscape & tablet/desktop) */}
      <div className="flex-1 grid grid-cols-1 landscape:grid-cols-2 sm:grid-cols-2 gap-2.5 landscape:gap-3 p-2.5 landscape:p-3 sm:p-4 min-h-0">
        {[leftSide, rightSide].map((side) => (
          <div
            key={side.teamIdx}
            role="button"
            tabIndex={0}
            onClick={side.inc}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                side.inc();
              }
            }}
            className={`relative rounded-3xl ${side.bgClass} transition-transform active:scale-[0.99] flex flex-col items-center justify-between p-3.5 landscape:p-3 sm:p-6 cursor-pointer overflow-hidden min-h-0`}
          >
            {/* Team Name & Roster Preview */}
            <div className="w-full text-center shrink-0">
              <div className="flex items-center justify-center gap-2 min-w-0">
                <h2 className="font-display text-lg landscape:text-xl sm:text-2xl font-extrabold tracking-tight truncate max-w-full">
                  {side.label}
                </h2>
                {side.status && (
                  <span className="text-xs font-bold text-amber-300 shrink-0">
                    · {side.status}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-white/80 truncate mt-0.5 max-w-full px-2">
                {side.names}
              </p>
            </div>

            {/* Giant Score Numeral */}
            <div className="font-mono tabular-nums font-extrabold leading-none tracking-tighter text-[22vw] landscape:text-[28vh] sm:text-[18vw] lg:text-[14rem] my-auto">
              {side.score}
            </div>

            {/* Bottom hint + -1 correction button */}
            <div className="w-full flex items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] text-white/65 font-medium">
                Toque na tela para +1
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  side.dec();
                }}
                aria-label={`Remover 1 ponto de ${side.label}`}
                className="min-h-[42px] landscape:min-h-[38px] min-w-[52px] px-3 rounded-2xl bg-black/25 hover:bg-black/35 text-white font-mono font-bold text-sm inline-flex items-center justify-center gap-1"
              >
                <Minus size={16} />
                <span>1</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Bottom Finish Match CTA */}
      <div className="px-3 pb-3 landscape:pb-2 pt-1 shrink-0">
        <button
          type="button"
          onClick={() => setShowFinishConfirm(true)}
          className="w-full min-h-[50px] landscape:min-h-[42px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-display font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 shadow-lg transition-colors"
        >
          <Flag size={17} />
          <span>
            Acabou a Partida ({score1} × {score2})
          </span>
        </button>
      </div>

      {/* Football Goal & Assist Quick Picker Overlay */}
      {!isVolley && pendingGoalSide !== null && (
        <div
          className="fixed inset-0 z-[115] bg-slate-950/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setPendingGoalSide(null)}
        >
          <div
            className="w-full sm:max-w-md bg-white text-slate-900 rounded-t-3xl sm:rounded-2xl p-5 space-y-4 pb-safe max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-extrabold text-slate-900">
                  ⚽ Gol de {pendingGoalSide === 1 ? label1 : label2}!
                </h3>
                <p className="text-xs text-slate-500">
                  Toque em quem marcou e (opcional) quem deu a assistência
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingGoalSide(null)}
                className="min-h-[36px] px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-600"
              >
                Pular
              </button>
            </div>

            <div>
              <p className="text-xs font-bold text-slate-700 mb-2">⚽ Quem fez o gol?</p>
              <div className="grid grid-cols-2 gap-1.5">
                {pendingTeamPlayers.map((p) => {
                  const selected = pickedScorerId === p.id;
                  return (
                    <button
                      key={`sc-${p.id}`}
                      type="button"
                      onClick={() => {
                        setPickedScorerId(selected ? null : p.id);
                        if (!selected && pickedAssistId === p.id) {
                          setPickedAssistId(null);
                        }
                      }}
                      className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold truncate transition-colors ${
                        selected
                          ? 'bg-emerald-700 border-emerald-700 text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      {p.name.split(' ')[0]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-slate-700 mb-2">👟 Assistência (opcional)</p>
              <div className="grid grid-cols-2 gap-1.5">
                {pendingTeamPlayers
                  .filter((p) => p.id !== pickedScorerId)
                  .map((p) => {
                    const selected = pickedAssistId === p.id;
                    return (
                      <button
                        key={`as-${p.id}`}
                        type="button"
                        onClick={() => setPickedAssistId(selected ? null : p.id)}
                        className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold truncate transition-colors ${
                          selected
                            ? 'bg-blue-700 border-blue-700 text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {p.name.split(' ')[0]}
                      </button>
                    );
                  })}
              </div>
            </div>

            <button
              type="button"
              onClick={confirmGoalAuthor}
              className="w-full min-h-[46px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition-colors"
            >
              {pickedScorerId !== null || pickedAssistId !== null
                ? 'Salvar Gol / Assistência'
                : 'Continuar sem marcar autor'}
            </button>
          </div>
        </div>
      )}

      {/* Finish Confirmation Overlay */}
      {showFinishConfirm && (
        <div
          className="fixed inset-0 z-[110] bg-slate-950/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowFinishConfirm(false)}
        >
          <div
            className="w-full sm:max-w-md bg-white text-slate-900 rounded-t-3xl sm:rounded-2xl p-6 space-y-5 pb-safe max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-center">
              <p className="text-xs font-semibold text-slate-500 truncate">
                Placar final · {label1} × {label2}
              </p>
              <p className="font-mono tabular-nums text-4xl font-extrabold text-slate-900 mt-1">
                {score1} × {score2}
              </p>
              {!isVolley && goalEvents.length > 0 && (
                <p className="text-xs text-emerald-700 font-semibold mt-1.5">
                  ⚽ {goalEvents.filter((g) => g.scorerId !== undefined).length} gol(s) · 👟{' '}
                  {goalEvents.filter((g) => g.assistId !== undefined).length} assistência(s) anotados
                </p>
              )}
              <p className="text-sm text-slate-600 mt-2">
                {leadingWinnerIdx !== null
                  ? `Confirmar vitória de ${leadingWinnerName} e voltar para os times?`
                  : 'O placar está empatado. Selecione quem venceu ou volte ao placar:'}
              </p>
            </div>

            {leadingWinnerIdx !== null ? (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => finishWithWinner(leadingWinnerIdx)}
                  className="w-full min-h-[50px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm inline-flex items-center justify-center gap-2"
                >
                  <CheckCircle2 size={18} className="shrink-0" />
                  <span className="truncate">Confirmar Vitória de {leadingWinnerName}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowFinishConfirm(false)}
                  className="w-full min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm"
                >
                  Voltar ao Placar
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className={`grid ${!isVolley ? 'grid-cols-3' : 'grid-cols-2'} gap-2`}>
                  <button
                    type="button"
                    onClick={() => finishWithWinner(team1Idx)}
                    className="min-h-[48px] px-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs inline-flex items-center justify-center gap-1"
                  >
                    <Trophy size={14} className="shrink-0" />
                    <span className="truncate">{label1}</span>
                  </button>
                  {!isVolley && (
                    <button
                      type="button"
                      onClick={() => finishWithWinner(null)}
                      className="min-h-[48px] rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs"
                    >
                      Empate
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => finishWithWinner(team2Idx)}
                    className="min-h-[48px] px-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs inline-flex items-center justify-center gap-1"
                  >
                    <Trophy size={14} className="shrink-0" />
                    <span className="truncate">{label2}</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setShowFinishConfirm(false)}
                  className="w-full min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm"
                >
                  Voltar ao Placar
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
