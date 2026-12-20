import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Flag,
  Maximize2,
  Minimize2,
  Minus,
  RotateCcw,
  Trophy,
  Undo2,
  Users,
  X,
} from 'lucide-react';
import type { TeamPlayerSlot } from '../../types/pelada';

type ScoreRule = 'free' | '15_win2' | '15_direct' | '21_win2' | '25_win2';
type FootballLayoutMode = 'players' | 'clean';

const SCOREBOARD_LAYOUT_STORAGE_KEY = 'pelada_football_scoreboard_layout';

export interface ScoreboardPlayerStatsDelta {
  [playerId: string]: {
    name: string;
    goals: number;
    assists: number;
  };
}

interface ScoreboardActionEvent {
  type: 'goal' | 'assist';
  side: 1 | 2;
  playerId?: number | string;
  playerName?: string;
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

  // Football scoreboard mode: 'players' (side-by-side ⚽ / 👟 buttons) vs 'clean' (giant tap-to-score)
  const [layoutMode, setLayoutMode] = useState<FootballLayoutMode>(() => {
    try {
      const saved = localStorage.getItem(SCOREBOARD_LAYOUT_STORAGE_KEY);
      return saved === 'clean' ? 'clean' : 'players';
    } catch {
      return 'players';
    }
  });
  const [actionEvents, setActionEvents] = useState<ScoreboardActionEvent[]>([]);

  const label1 = (team1Name || '').trim() || `Time ${team1Idx + 1}`;
  const label2 = (team2Name || '').trim() || `Time ${team2Idx + 1}`;

  const showPlayersPanel = !isVolley && layoutMode === 'players';

  const handleChangeLayoutMode = (mode: FootballLayoutMode) => {
    setLayoutMode(mode);
    try {
      localStorage.setItem(SCOREBOARD_LAYOUT_STORAGE_KEY, mode);
    } catch {
      // Ignore storage failures
    }
  };

  // Reset scores whenever a new match opens
  useEffect(() => {
    if (open) {
      setScore1(0);
      setScore2(0);
      setSwappedSides(false);
      setShowFinishConfirm(false);
      setRule(isVolley ? '15_win2' : 'free');
      setActionEvents([]);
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

  // Compute live per-player goals/assists from actionEvents
  const playerStatsDelta = useMemo<ScoreboardPlayerStatsDelta>(() => {
    const delta: ScoreboardPlayerStatsDelta = {};
    if (isVolley) return delta;
    actionEvents.forEach((ev) => {
      if (ev.playerId === undefined || !ev.playerName) return;
      const key = String(ev.playerId);
      if (!delta[key]) delta[key] = { name: ev.playerName, goals: 0, assists: 0 };
      if (ev.type === 'goal') delta[key].goals += 1;
      if (ev.type === 'assist') delta[key].assists += 1;
    });
    return delta;
  }, [actionEvents, isVolley]);

  const statsSummaryList = useMemo(
    () =>
      Object.values(playerStatsDelta)
        .filter((d) => d.goals > 0 || d.assists > 0)
        .sort((a, b) => b.goals - a.goals || b.assists - a.assists),
    [playerStatsDelta]
  );

  if (!open) return null;

  const firstNameOf = (name: string) => String(name || '').trim().split(/\s+/)[0] || name;

  const firstNames = (slots: TeamPlayerSlot[]) =>
    slots
      .filter((p) => !p.isGhost)
      .map((p) => firstNameOf(p.name))
      .join(', ');

  // Generic +1 (own goal / unmarked goal / volley point)
  const handleGenericScoreIncrement = (side: 1 | 2) => {
    if (side === 1) setScore1((s) => s + 1);
    else setScore2((s) => s + 1);

    if (!isVolley) {
      setActionEvents((prev) => [...prev, { type: 'goal', side }]);
    }
  };

  // Direct 1-tap player goal: adds +1 to team score AND +1 goal to player
  const handlePlayerGoal = (side: 1 | 2, player: TeamPlayerSlot) => {
    if (side === 1) setScore1((s) => s + 1);
    else setScore2((s) => s + 1);
    setActionEvents((prev) => [
      ...prev,
      { type: 'goal', side, playerId: player.id, playerName: player.name },
    ]);
  };

  // Direct 1-tap player assist: adds +1 assist independently (no score change, no forced prompt)
  const handlePlayerAssist = (side: 1 | 2, player: TeamPlayerSlot) => {
    setActionEvents((prev) => [
      ...prev,
      { type: 'assist', side, playerId: player.id, playerName: player.name },
    ]);
  };

  // Remove 1 goal from a specific player (and -1 from their team's score)
  const handleRemovePlayerGoal = (side: 1 | 2, playerId: number | string) => {
    let removeIdx = -1;
    for (let i = actionEvents.length - 1; i >= 0; i--) {
      if (actionEvents[i].type === 'goal' && String(actionEvents[i].playerId) === String(playerId)) {
        removeIdx = i;
        break;
      }
    }
    if (removeIdx < 0) return;
    if (side === 1) setScore1((s) => Math.max(0, s - 1));
    else setScore2((s) => Math.max(0, s - 1));
    setActionEvents((prev) => [...prev.slice(0, removeIdx), ...prev.slice(removeIdx + 1)]);
  };

  // Remove 1 assist from a specific player
  const handleRemovePlayerAssist = (playerId: number | string) => {
    setActionEvents((prev) => {
      for (let i = prev.length - 1; i >= 0; i--) {
        if (prev[i].type === 'assist' && String(prev[i].playerId) === String(playerId)) {
          return [...prev.slice(0, i), ...prev.slice(i + 1)];
        }
      }
      return prev;
    });
  };

  // Team -1 button: decrements score & removes the most recent goal event for that side
  const handleScoreDecrement = (side: 1 | 2) => {
    if (side === 1) setScore1((s) => Math.max(0, s - 1));
    else setScore2((s) => Math.max(0, s - 1));

    if (!isVolley) {
      setActionEvents((prev) => {
        for (let i = prev.length - 1; i >= 0; i--) {
          if (prev[i].type === 'goal' && prev[i].side === side) {
            return [...prev.slice(0, i), ...prev.slice(i + 1)];
          }
        }
        return prev;
      });
    }
  };

  // Undo exact last ⚽ or 👟 action
  const handleUndoLastAction = () => {
    if (actionEvents.length === 0) return;
    const last = actionEvents[actionEvents.length - 1];
    setActionEvents((prev) => prev.slice(0, -1));
    if (last.type === 'goal') {
      if (last.side === 1) setScore1((s) => Math.max(0, s - 1));
      else setScore2((s) => Math.max(0, s - 1));
    }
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

  const side1Data = {
    sideNum: 1 as const,
    teamIdx: team1Idx,
    label: label1,
    players: team1Players.filter((p) => !p.isGhost),
    names: firstNames(team1Players),
    score: score1,
    status: status1,
    inc: () => handleGenericScoreIncrement(1),
    dec: () => handleScoreDecrement(1),
    bgClass: 'bg-blue-700',
    scoreHoverClass: 'active:bg-blue-800/80',
  };

  const side2Data = {
    sideNum: 2 as const,
    teamIdx: team2Idx,
    label: label2,
    players: team2Players.filter((p) => !p.isGhost),
    names: firstNames(team2Players),
    score: score2,
    status: status2,
    inc: () => handleGenericScoreIncrement(2),
    dec: () => handleScoreDecrement(2),
    bgClass: 'bg-rose-700',
    scoreHoverClass: 'active:bg-rose-800/80',
  };

  const leftSide = swappedSides ? side2Data : side1Data;
  const rightSide = swappedSides ? side1Data : side2Data;

  const leadingWinnerIdx =
    score1 > score2 ? team1Idx : score2 > score1 ? team2Idx : null;
  const leadingWinnerName =
    leadingWinnerIdx === team1Idx ? label1 : leadingWinnerIdx === team2Idx ? label2 : '';

  const finishWithWinner = (winnerIdx: number | null) => {
    const hasDelta = !isVolley && Object.keys(playerStatsDelta).length > 0;
    onFinishMatch(
      winnerIdx,
      { s1: score1, s2: score2 },
      hasDelta ? playerStatsDelta : undefined
    );
  };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950 text-white flex flex-col select-none pt-safe pb-safe">
      {/* Compact Top Control Bar */}
      <div className="px-3 py-2 landscape:py-1.5 flex items-center justify-between gap-2 bg-slate-950 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          {isVolley ? (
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
          ) : (
            <div className="inline-flex p-0.5 rounded-xl bg-white/10 border border-white/10 shrink-0">
              <button
                type="button"
                onClick={() => handleChangeLayoutMode('players')}
                className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  layoutMode === 'players'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-white/75 hover:text-white'
                }`}
              >
                <Users size={13} />
                <span>Jogadores</span>
              </button>
              <button
                type="button"
                onClick={() => handleChangeLayoutMode('clean')}
                className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  layoutMode === 'clean'
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-white/75 hover:text-white'
                }`}
              >
                Limpo
              </button>
            </div>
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
              setActionEvents([]);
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

      {/* Main Scoreboard Area */}
      <div className="flex-1 grid grid-cols-1 landscape:grid-cols-2 sm:grid-cols-2 gap-2.5 landscape:gap-3 p-2.5 landscape:p-3 sm:p-4 min-h-0">
        {[leftSide, rightSide].map((side, panelPos) => {
          // Clean Mode (Vôlei OR Football "Limpo")
          if (!showPlayersPanel) {
            return (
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
                className={`relative rounded-3xl ${side.bgClass} ${side.scoreHoverClass} transition-transform active:scale-[0.99] flex flex-col items-center justify-between p-3.5 landscape:p-3 sm:p-6 cursor-pointer overflow-hidden min-h-0`}
              >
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

                <div className="font-mono tabular-nums font-extrabold leading-none tracking-tighter text-[22vw] landscape:text-[28vh] sm:text-[18vw] lg:text-[14rem] my-auto">
                  {side.score}
                </div>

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
            );
          }

          // Football "Jogadores" Mode: Players column beside the score
          // Mirror symmetric on landscape/desktop: Left panel = [Players | Score], Right panel = [Score | Players]
          // Portrait mobile: [Score | Players] for natural left-to-right scanning
          const mirrorPlayersFirstOnWide = panelPos === 0;

          const scoreBlock = (
            <div
              role="button"
              tabIndex={0}
              onClick={side.inc}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  side.inc();
                }
              }}
              className={`w-[38%] landscape:w-[42%] sm:w-[42%] shrink-0 rounded-2xl bg-black/15 hover:bg-black/20 ${side.scoreHoverClass} p-2.5 landscape:p-3 flex flex-col items-center justify-between cursor-pointer transition-colors min-h-0`}
            >
              <h2 className="font-display text-sm landscape:text-base sm:text-lg font-extrabold tracking-tight text-center truncate w-full">
                {side.label}
              </h2>

              <div className="font-mono tabular-nums font-extrabold leading-none tracking-tighter text-[15vw] landscape:text-[22vh] sm:text-[11vw] lg:text-[8.5rem] my-auto">
                {side.score}
              </div>

              <div className="w-full flex items-center justify-between gap-1 shrink-0">
                <span className="text-[10px] text-white/65 font-medium truncate">
                  Toque +1
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    side.dec();
                  }}
                  aria-label={`Remover 1 gol de ${side.label}`}
                  className="min-h-[34px] min-w-[42px] px-2 rounded-xl bg-black/30 hover:bg-black/45 text-white font-mono font-bold text-xs inline-flex items-center justify-center gap-0.5 shrink-0"
                >
                  <Minus size={13} />
                  <span>1</span>
                </button>
              </div>
            </div>
          );

          const playersBlock = (
            <div className="flex-1 min-w-0 min-h-0 flex flex-col">
              <div className="flex items-center justify-between px-1 pb-1 text-[10px] font-semibold uppercase tracking-wide text-white/70 shrink-0">
                <span>Jogadores</span>
                <span>⚽ Gol · 👟 Assist</span>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-0.5">
                {side.players.map((p) => {
                  const st = playerStatsDelta[String(p.id)];
                  const pGoals = st?.goals || 0;
                  const pAssists = st?.assists || 0;
                  return (
                    <div
                      key={p.id}
                      className="rounded-xl bg-black/20 px-2 py-1.5 flex items-center justify-between gap-1.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 min-w-0">
                          {p.isSpecial && (
                            <span className="text-xs leading-none shrink-0" aria-label="Goleiro">
                              🧤
                            </span>
                          )}
                          <span className="text-xs landscape:text-sm font-bold text-white truncate">
                            {firstNameOf(p.name)}
                          </span>
                        </div>
                        {(pGoals > 0 || pAssists > 0) && (
                          <div className="flex flex-wrap items-center gap-1 mt-1">
                            {pGoals > 0 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemovePlayerGoal(side.sideNum, p.id);
                                }}
                                title={`Remover 1 gol de ${p.name}`}
                                aria-label={`Remover 1 gol de ${p.name}`}
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-white/20 hover:bg-white/30 active:scale-95 text-[10px] font-mono font-bold text-white transition-transform"
                              >
                                <span>{pGoals}⚽</span>
                                <span className="opacity-75 text-[11px] leading-none">×</span>
                              </button>
                            )}
                            {pAssists > 0 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemovePlayerAssist(p.id);
                                }}
                                title={`Remover 1 assistência de ${p.name}`}
                                aria-label={`Remover 1 assistência de ${p.name}`}
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-black/30 hover:bg-black/45 active:scale-95 text-[10px] font-mono font-bold text-white transition-transform"
                              >
                                <span>{pAssists}👟</span>
                                <span className="opacity-75 text-[11px] leading-none">×</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handlePlayerGoal(side.sideNum, p);
                          }}
                          aria-label={`Gol de ${p.name}`}
                          title={`Marcar gol (+1) para ${p.name}`}
                          className="min-h-[36px] min-w-[38px] px-2 rounded-lg bg-white/20 hover:bg-white/30 active:scale-95 text-white font-bold text-sm flex items-center justify-center transition-transform"
                        >
                          ⚽
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handlePlayerAssist(side.sideNum, p);
                          }}
                          aria-label={`Assistência de ${p.name}`}
                          title={`Marcar assistência para ${p.name}`}
                          className="min-h-[36px] min-w-[38px] px-2 rounded-lg bg-black/25 hover:bg-black/40 active:scale-95 text-white font-bold text-sm flex items-center justify-center transition-transform"
                        >
                          👟
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );

          return (
            <div
              key={side.teamIdx}
              className={`rounded-3xl ${side.bgClass} p-2.5 landscape:p-3 flex gap-2.5 overflow-hidden min-h-0 ${
                mirrorPlayersFirstOnWide
                  ? 'flex-row landscape:flex-row-reverse sm:flex-row-reverse'
                  : 'flex-row'
              }`}
            >
              {scoreBlock}
              {playersBlock}
            </div>
          );
        })}
      </div>

      {/* Bottom Finish Match + Clear Undo CTA */}
      <div className="px-3 pb-3 landscape:pb-2 pt-1 shrink-0 flex items-center gap-2">
        {!isVolley && actionEvents.length > 0 && (
          <button
            type="button"
            onClick={handleUndoLastAction}
            aria-label="Desfazer último gol ou assistência"
            className="min-h-[50px] landscape:min-h-[42px] px-3.5 rounded-2xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-display font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
          >
            <Undo2 size={16} />
            <span>Desfazer</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setShowFinishConfirm(true)}
          className="flex-1 min-h-[50px] landscape:min-h-[42px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-display font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 shadow-lg transition-colors"
        >
          <Flag size={17} />
          <span className="truncate">
            Acabou a Partida ({score1} × {score2})
          </span>
        </button>
      </div>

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
              {!isVolley && statsSummaryList.length > 0 && (
                <div className="mt-2.5 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200/80 text-left">
                  <p className="text-[11px] font-bold text-emerald-800 mb-1">
                    Resumo da partida
                  </p>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-800 font-medium">
                    {statsSummaryList.map((item) => (
                      <span key={item.name} className="whitespace-nowrap">
                        {firstNameOf(item.name)}:{' '}
                        {item.goals > 0 ? `${item.goals}⚽` : ''}
                        {item.goals > 0 && item.assists > 0 ? ' ' : ''}
                        {item.assists > 0 ? `${item.assists}👟` : ''}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <p className="text-sm text-slate-600 mt-2.5">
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
