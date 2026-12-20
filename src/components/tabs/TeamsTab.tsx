import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  MessageSquare,
  Minus,
  MonitorPlay,
  Pencil,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Send,
  Shuffle,
  Trash2,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { usePelada } from '../../context/PeladaContext';
import { auth, DEFAULT_BOT_URL } from '../../services/firebase';
import {
  buildMvpShareMessage,
  buildMvpVoteUrl,
  createMvpRoundFromPlayers,
  getMvpAwardTitle,
} from '../../services/mvpVoting';
import { drawBalancedTeams, exportTeamsAsImage } from '../../services/teamBalancer';
import {
  getAvulsoPlans,
  type ManageTab,
  type MvpVoteRound,
  type SessionPlayerStat,
  type TeamPlayerSlot,
} from '../../types/pelada';
import { BottomSheet } from '../ui/Primitives';
import { FullscreenScoreboard, type ScoreboardPlayerStatsDelta } from './FullscreenScoreboard';

export const TeamsTab: React.FC<{ onGoToTab: (t: ManageTab) => void }> = ({ onGoToTab }) => {
  const {
    currentPelada,
    peladaPlayers,
    isAdmin,
    isDemoMode,
    isVolley,
    updatePelada,
    batchUpdatePlayers,
    notify,
    askConfirm,
  } = usePelada();

  const [playersPerTeam, setPlayersPerTeam] = useState(isVolley ? 6 : 5);
  const [teams, setTeams] = useState<TeamPlayerSlot[][]>([]);
  const [isMatchActive, setIsMatchActive] = useState(false);
  const [useScoreboardMode, setUseScoreboardMode] = useState(false);
  const [isStartModePromptOpen, setIsStartModePromptOpen] = useState(false);
  const [isScoreboardOpen, setIsScoreboardOpen] = useState(false);

  const [sessionStats, setSessionStats] = useState<Record<string | number, SessionPlayerStat>>({});
  const [statsHistory, setStatsHistory] = useState<
    Array<{
      stats: Record<string | number, SessionPlayerStat>;
      teams: TeamPlayerSlot[][];
      match: { t1: number | ''; t2: number | '' };
    }>
  >([]);
  const [lastLoserIdx, setLastLoserIdx] = useState<number | null>(null);
  const [selectedSwap, setSelectedSwap] = useState<{ tIdx: number; pIdx: number } | null>(null);
  const [swapHistory, setSwapHistory] = useState<TeamPlayerSlot[][][]>([]);

  // Original fast match selector (Time X Time)
  const [currentMatch, setCurrentMatch] = useState<{ t1: number | ''; t2: number | '' }>({
    t1: '',
    t2: '',
  });

  // Modals / Sheets
  const [isRulesOpen, setIsRulesOpen] = useState(false);
  const [ruleP1, setRuleP1] = useState('');
  const [ruleP2, setRuleP2] = useState('');
  const [isFinishOpen, setIsFinishOpen] = useState(false);
  const [confirmedIds, setConfirmedIds] = useState<number[]>([]);
  const [exportingImg, setExportingImg] = useState(false);
  const [createdVoteRound, setCreatedVoteRound] = useState<MvpVoteRound | null>(null);
  const [sendingVoteBot, setSendingVoteBot] = useState(false);
  const [isRenameTeamsOpen, setIsRenameTeamsOpen] = useState(false);
  const [focusedTeamIdx, setFocusedTeamIdx] = useState<number>(0);
  const [draftTeamNames, setDraftTeamNames] = useState<string[]>([]);
  const [isGoalsSheetOpen, setIsGoalsSheetOpen] = useState(false);
  const [goalsSheetScope, setGoalsSheetScope] = useState<'match' | 'all'>('match');

  // Hydrate from cloud/demo activeMatch or draftMatch
  useEffect(() => {
    if (!currentPelada) return;
    if (currentPelada.activeMatch?.teams && currentPelada.activeMatch.teams.length > 0) {
      setTeams(currentPelada.activeMatch.teams);
      setSessionStats(currentPelada.activeMatch.sessionPlayerStats || {});
      setCurrentMatch(currentPelada.activeMatch.currentMatch || { t1: '', t2: '' });
      setIsMatchActive(true);
    } else if (currentPelada.draftMatch?.teams && currentPelada.draftMatch.teams.length > 0) {
      setTeams(currentPelada.draftMatch.teams);
      setIsMatchActive(false);
      setCurrentMatch({ t1: '', t2: '' });
    }
  }, [currentPelada?.id]);

  if (!currentPelada) return null;

  const activePlayers = useMemo(
    () => peladaPlayers.filter((p) => p.playingToday),
    [peladaPlayers]
  );
  const incompatibilities = currentPelada.incompatibilities || [];
  const avulsoPlans = useMemo(() => getAvulsoPlans(currentPelada), [currentPelada]);
  const isRandomMode = currentPelada.drawMode === 'random';
  const keepGoalkeepers = !isVolley && Boolean(currentPelada.keepGoalkeepers);

  const handleToggleKeepGoalkeepers = async () => {
    const nextVal = !keepGoalkeepers;
    await updatePelada(currentPelada.id, { keepGoalkeepers: nextVal });
    notify(
      nextVal
        ? '🧤 Goleiros fixos ativado! Ao trocar de time, o goleiro vai automático.'
        : 'Goleiros fixos desativado.',
      'info'
    );
  };

  const accentBg = isVolley ? 'bg-blue-700' : 'bg-emerald-700';
  const accentBtn = isVolley
    ? 'bg-blue-700 hover:bg-blue-800 text-white'
    : 'bg-emerald-700 hover:bg-emerald-800 text-white';
  const accentSecBg = isVolley ? 'bg-indigo-600' : 'bg-teal-600';
  const accentText = isVolley ? 'text-blue-700' : 'text-emerald-700';
  const accentSoft = isVolley ? 'bg-blue-50 text-blue-800' : 'bg-emerald-50 text-emerald-800';

  const savedTeamNames = currentPelada.teamNames || [];
  const getTeamName = (idx: number) => {
    const custom = (savedTeamNames[idx] || '').trim();
    return custom || `Time ${idx + 1}`;
  };
  const getTeamHeaderLabel = (idx: number) => {
    const custom = (savedTeamNames[idx] || '').trim();
    return custom || `T${idx + 1}`;
  };

  const openRenameTeamsSheet = (focusIdx = 0) => {
    const nextDraft = teams.map((_, i) => savedTeamNames[i] || '');
    setDraftTeamNames(nextDraft);
    setFocusedTeamIdx(focusIdx);
    setIsRenameTeamsOpen(true);
  };

  const handleSaveTeamNames = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftTeamNames.map((n) => n.trim());
    await updatePelada(currentPelada.id, { teamNames: cleaned });
    setIsRenameTeamsOpen(false);
    notify('Nomes dos times atualizados!');
  };

  const handleResetTeamNames = async () => {
    const cleared = teams.map(() => '');
    setDraftTeamNames(cleared);
    await updatePelada(currentPelada.id, { teamNames: [] });
    setIsRenameTeamsOpen(false);
    notify('Nomes restaurados para Time 1, Time 2...', 'info');
  };

  const syncMatch = async (
    nextTeams: TeamPlayerSlot[][],
    nextMatch: { t1: number | ''; t2: number | '' },
    nextStats: Record<string | number, SessionPlayerStat>
  ) => {
    await updatePelada(currentPelada.id, {
      activeMatch: {
        teams: nextTeams,
        currentMatch: nextMatch,
        sessionPlayerStats: nextStats,
        updatedAt: Date.now(),
      },
      draftMatch: null,
    });
  };

  const handleDraw = async () => {
    if (activePlayers.length < 2) {
      notify('Marque pelo menos 2 jogadores presentes na aba Jogadores.', 'error');
      return;
    }
    const drawn = drawBalancedTeams({
      activePlayers,
      playersPerTeam,
      mode: currentPelada.drawMode || 'balanced',
      incompatibilities,
      sport: currentPelada.sport,
      keepGoalkeepers,
    });
    setTeams(drawn);
    setSelectedSwap(null);
    setSwapHistory([]);
    setStatsHistory([]);
    setSessionStats({});
    setCurrentMatch({ t1: '', t2: '' });
    setIsMatchActive(false);

    await updatePelada(currentPelada.id, {
      draftMatch: { teams: drawn, updatedAt: Date.now() },
      activeMatch: null,
    });
    notify(`${drawn.length} times sorteados!`);
  };

  const pinGoalkeepersAtTop = (team: TeamPlayerSlot[]): TeamPlayerSlot[] => {
    const gks = team.filter((slot) => !slot.isGhost && Boolean(slot.isSpecial));
    const outfield = team.filter((slot) => !slot.isGhost && !slot.isSpecial);
    const ghosts = team.filter((slot) => Boolean(slot.isGhost));
    return [...gks, ...outfield, ...ghosts];
  };

  const handleTapSlot = async (tIdx: number, pIdx: number) => {
    if (!isAdmin) return;
    if (!selectedSwap) {
      setSelectedSwap({ tIdx, pIdx });
      return;
    }
    if (selectedSwap.tIdx === tIdx && selectedSwap.pIdx === pIdx) {
      setSelectedSwap(null);
      return;
    }

    const prevCopy = teams.map((t) => [...t]);
    const nextTeams = teams.map((t) => [...t]);
    const a = nextTeams[selectedSwap.tIdx][selectedSwap.pIdx];
    const b = nextTeams[tIdx][pIdx];
    nextTeams[selectedSwap.tIdx][selectedSwap.pIdx] = b;
    nextTeams[tIdx][pIdx] = a;

    if (!isVolley && (a?.isSpecial || b?.isSpecial)) {
      nextTeams[selectedSwap.tIdx] = pinGoalkeepersAtTop(nextTeams[selectedSwap.tIdx]);
      if (tIdx !== selectedSwap.tIdx) {
        nextTeams[tIdx] = pinGoalkeepersAtTop(nextTeams[tIdx]);
      }
    }

    setSwapHistory((prev) => [...prev.slice(-15), prevCopy]);
    setTeams(nextTeams);
    setSelectedSwap(null);

    if (isMatchActive) {
      await syncMatch(nextTeams, currentMatch, sessionStats);
    } else {
      await updatePelada(currentPelada.id, {
        draftMatch: { teams: nextTeams, updatedAt: Date.now() },
      });
    }
  };

  const undoSwap = async () => {
    if (swapHistory.length === 0) return;
    const prev = swapHistory[swapHistory.length - 1];
    setSwapHistory((h) => h.slice(0, -1));
    setTeams(prev);
    setSelectedSwap(null);
    if (isMatchActive) {
      await syncMatch(prev, currentMatch, sessionStats);
    } else {
      await updatePelada(currentPelada.id, {
        draftMatch: { teams: prev, updatedAt: Date.now() },
      });
    }
    notify('Troca desfeita.', 'info');
  };

  const confirmStartSession = async (withScoreboard: boolean) => {
    setUseScoreboardMode(withScoreboard);
    setIsStartModePromptOpen(false);
    setIsMatchActive(true);
    await syncMatch(teams, currentMatch, sessionStats);
    notify(
      withScoreboard
        ? 'Modo Placar ativado! Selecione os 2 times abaixo para abrir o placar.'
        : 'Modo Rápido ativado! Selecione os 2 times abaixo para marcar vitórias.'
    );
  };

  const pullGoalkeepersForMatchup = (
    sourceTeams: TeamPlayerSlot[][],
    t1: number,
    t2: number,
    preferredDonorIdx?: number | null
  ): {
    nextTeams: TeamPlayerSlot[][];
    transfers: Array<{
      gkName: string;
      swappedOutName?: string;
      fromIdx: number;
      toIdx: number;
    }>;
  } => {
    const nextTeams = sourceTeams.map((team) => [...team]);
    const transfers: Array<{
      gkName: string;
      swappedOutName?: string;
      fromIdx: number;
      toIdx: number;
    }> = [];

    if (!keepGoalkeepers || nextTeams.length < 3) {
      return { nextTeams, transfers };
    }

    const hasGk = (team: TeamPlayerSlot[]) =>
      team.some((slot) => !slot.isGhost && Boolean(slot.isSpecial));

    const moveGk = (donorIdx: number, receiverIdx: number) => {
      const donor = nextTeams[donorIdx];
      const gkPos = donor.findIndex((slot) => !slot.isGhost && Boolean(slot.isSpecial));
      if (gkPos < 0) return;

      const [gkSlot] = donor.splice(gkPos, 1);
      const receiver = nextTeams[receiverIdx];
      const ghostIdx = receiver.findIndex((slot) => slot.isGhost);
      let swappedOutName: string | undefined;

      if (ghostIdx >= 0) {
        // Receiver has an open "+ Vaga" slot: GK fills it directly
        receiver.splice(ghostIdx, 1);
        receiver.unshift(gkSlot);
        if (donor.length < playersPerTeam) {
          donor.push({
            id: `vaga_${Math.random().toString(36).substring(2, 9)}`,
            name: 'Vaga Livre',
            isGhost: true,
          });
        }
      } else if (receiver.length >= playersPerTeam) {
        // Receiver is already full (e.g. 5 outfield players): swap 1 outfield player back to donor so both teams keep exact size
        let swapOutIdx = -1;
        for (let i = receiver.length - 1; i >= 0; i--) {
          if (!receiver[i].isGhost && !receiver[i].isSpecial) {
            swapOutIdx = i;
            break;
          }
        }
        if (swapOutIdx >= 0) {
          const [outfieldPlayer] = receiver.splice(swapOutIdx, 1);
          swappedOutName = outfieldPlayer.name;
          const donorGhostIdx = donor.findIndex((slot) => slot.isGhost);
          if (donorGhostIdx >= 0) {
            donor.splice(donorGhostIdx, 1);
          }
          donor.push(outfieldPlayer);
        } else if (donor.length < playersPerTeam) {
          donor.push({
            id: `vaga_${Math.random().toString(36).substring(2, 9)}`,
            name: 'Vaga Livre',
            isGhost: true,
          });
        }
        receiver.unshift(gkSlot);
      } else {
        // Receiver still has room (< playersPerTeam)
        receiver.unshift(gkSlot);
        if (donor.length < playersPerTeam) {
          donor.push({
            id: `vaga_${Math.random().toString(36).substring(2, 9)}`,
            name: 'Vaga Livre',
            isGhost: true,
          });
        }
      }

      transfers.push({
        gkName: gkSlot.name,
        swappedOutName,
        fromIdx: donorIdx,
        toIdx: receiverIdx,
      });
    };

    const playingIndices = [t1, t2];
    for (const targetIdx of playingIndices) {
      if (hasGk(nextTeams[targetIdx])) continue;

      const restingIndices = nextTeams
        .map((_, idx) => idx)
        .filter((idx) => idx !== t1 && idx !== t2);

      if (
        preferredDonorIdx !== undefined &&
        preferredDonorIdx !== null &&
        restingIndices.includes(preferredDonorIdx)
      ) {
        restingIndices.sort((a, b) =>
          a === preferredDonorIdx ? -1 : b === preferredDonorIdx ? 1 : 0
        );
      }

      const donorIdx = restingIndices.find((idx) => hasGk(nextTeams[idx]));
      if (donorIdx !== undefined) {
        moveGk(donorIdx, targetIdx);
      }
    }

    return { nextTeams, transfers };
  };

  const formatGkTransferNote = (
    transfers: Array<{
      gkName: string;
      swappedOutName?: string;
      fromIdx: number;
      toIdx: number;
    }>
  ) =>
    transfers
      .map((tr) =>
        tr.swappedOutName
          ? `${firstName(tr.gkName)} → ${getTeamName(tr.toIdx)} (${firstName(
              tr.swappedOutName
            )} → ${getTeamName(tr.fromIdx)})`
          : `${firstName(tr.gkName)} → ${getTeamName(tr.toIdx)}`
      )
      .join(', ');

  const selectMatchSide = async (side: 't1' | 't2', teamIdx: number) => {
    const nextMatch = { ...currentMatch, [side]: teamIdx };
    let nextTeams = teams;
    let gkTransfers: Array<{
      gkName: string;
      swappedOutName?: string;
      fromIdx: number;
      toIdx: number;
    }> = [];

    if (
      keepGoalkeepers &&
      teams.length >= 3 &&
      nextMatch.t1 !== '' &&
      nextMatch.t2 !== '' &&
      nextMatch.t1 !== nextMatch.t2
    ) {
      const res = pullGoalkeepersForMatchup(
        teams,
        Number(nextMatch.t1),
        Number(nextMatch.t2),
        lastLoserIdx
      );
      nextTeams = res.nextTeams;
      gkTransfers = res.transfers;
      if (gkTransfers.length > 0) {
        setTeams(nextTeams);
        setLastLoserIdx(null);
      }
    }

    setCurrentMatch(nextMatch);
    if (isMatchActive) {
      await syncMatch(nextTeams, nextMatch, sessionStats);
    }

    if (gkTransfers.length > 0) {
      notify(`🧤 Goleiro ajustado: ${formatGkTransferNote(gkTransfers)}`, 'info');
    }
  };

  const adjustPlayerGoalAssist = async (
    player: TeamPlayerSlot,
    field: 'goals' | 'assists',
    delta: 1 | -1
  ) => {
    if (player.isGhost) return;
    const nextStats: Record<string | number, SessionPlayerStat> = JSON.parse(
      JSON.stringify(sessionStats)
    );
    const existing = nextStats[player.id] || {
      name: player.name,
      wins: 0,
      matches: 0,
      goals: 0,
      assists: 0,
    };
    const nextVal = Math.max(0, Number(existing[field] || 0) + delta);
    nextStats[player.id] = {
      ...existing,
      name: player.name,
      [field]: nextVal,
    };
    setSessionStats(nextStats);
    if (isMatchActive) {
      await syncMatch(teams, currentMatch, nextStats);
    }
  };

  const recordMatchResult = async (
    winnerIdx: number | null,
    finalScore?: { s1: number; s2: number },
    playerStatsDelta?: ScoreboardPlayerStatsDelta
  ) => {
    if (currentMatch.t1 === '' || currentMatch.t2 === '' || currentMatch.t1 === currentMatch.t2) {
      return;
    }

    const t1 = Number(currentMatch.t1);
    const t2 = Number(currentMatch.t2);

    const snapshot = {
      stats: JSON.parse(JSON.stringify(sessionStats)) as Record<string | number, SessionPlayerStat>,
      teams: teams.map((team) => [...team]),
      match: { ...currentMatch },
    };
    const nextStats: Record<string | number, SessionPlayerStat> = JSON.parse(
      JSON.stringify(sessionStats)
    );

    const applyToTeam = (idx: number, won: boolean) => {
      teams[idx].forEach((slot) => {
        if (slot.isGhost) return;
        if (!nextStats[slot.id]) {
          nextStats[slot.id] = { name: slot.name, wins: 0, matches: 0, goals: 0, assists: 0 };
        }
        nextStats[slot.id].matches += 1;
        if (won) nextStats[slot.id].wins += 1;
      });
    };

    applyToTeam(t1, winnerIdx === t1);
    applyToTeam(t2, winnerIdx === t2);

    if (playerStatsDelta) {
      Object.entries(playerStatsDelta).forEach(([pid, d]) => {
        const key = nextStats[Number(pid)] ? Number(pid) : pid;
        if (!nextStats[key]) {
          nextStats[key] = { name: d.name, wins: 0, matches: 0, goals: 0, assists: 0 };
        }
        nextStats[key].goals = Number(nextStats[key].goals || 0) + Number(d.goals || 0);
        nextStats[key].assists = Number(nextStats[key].assists || 0) + Number(d.assists || 0);
      });
    }

    let nextTeams = teams;
    let nextMatch: { t1: number | ''; t2: number | '' } = { t1: '', t2: '' };
    let gkTransfers: Array<{
      gkName: string;
      swappedOutName?: string;
      fromIdx: number;
      toIdx: number;
    }> = [];

    if (keepGoalkeepers && winnerIdx !== null && teams.length >= 3) {
      const loserIdx = winnerIdx === t1 ? t2 : t1;
      if (teams.length === 3) {
        const enteringIdx = [0, 1, 2].find((i) => i !== t1 && i !== t2);
        if (enteringIdx !== undefined) {
          nextMatch = { t1: winnerIdx, t2: enteringIdx };
          const res = pullGoalkeepersForMatchup(teams, winnerIdx, enteringIdx, loserIdx);
          nextTeams = res.nextTeams;
          gkTransfers = res.transfers;
          setLastLoserIdx(null);
        }
      } else {
        // 4+ teams: keep winner ready on t1 and prefer pulling loser's GK when organizer picks t2
        nextMatch = { t1: winnerIdx, t2: '' };
        setLastLoserIdx(loserIdx);
      }
    } else {
      setLastLoserIdx(null);
    }

    setStatsHistory((prev) => [...prev, snapshot]);
    setTeams(nextTeams);
    setSessionStats(nextStats);
    setCurrentMatch(nextMatch);
    setIsScoreboardOpen(false);

    await syncMatch(nextTeams, nextMatch, nextStats);

    const scoreSuffix = finalScore ? ` (${finalScore.s1}×${finalScore.s2})` : '';
    const gkSuffix =
      gkTransfers.length > 0 ? ` · 🧤 ${formatGkTransferNote(gkTransfers)}` : '';

    if (winnerIdx === null) {
      notify(`Empate registrado${scoreSuffix}!`);
    } else {
      notify(`Vitória de ${getTeamName(winnerIdx)} registrada${scoreSuffix}!${gkSuffix}`);
    }
  };

  const undoLastMatch = async () => {
    if (statsHistory.length === 0) return;
    const prev = statsHistory[statsHistory.length - 1];
    setStatsHistory((h) => h.slice(0, -1));
    setSessionStats(prev.stats);
    setTeams(prev.teams);
    setCurrentMatch(prev.match);
    setLastLoserIdx(null);
    await syncMatch(prev.teams, prev.match, prev.stats);
    notify('Último placar desfeito.', 'info');
  };

  const handleClearDraft = async () => {
    setTeams([]);
    setSelectedSwap(null);
    setSwapHistory([]);
    await updatePelada(currentPelada.id, { draftMatch: null });
  };

  const handleCancelAll = () => {
    askConfirm({
      title: 'Cancelar e sair do jogo?',
      message: 'O histórico de partidas desta sessão não será salvo.',
      confirmLabel: 'Cancelar Tudo',
      danger: true,
      onConfirm: async () => {
        setTeams([]);
        setIsMatchActive(false);
        setIsScoreboardOpen(false);
        setSessionStats({});
        setStatsHistory([]);
        setCurrentMatch({ t1: '', t2: '' });
        setSelectedSwap(null);
        await updatePelada(currentPelada.id, { activeMatch: null, draftMatch: null });
        notify('Sessão cancelada.', 'info');
      },
    });
  };

  const openFinishSheet = () => {
    const presentIds = peladaPlayers.filter((p) => p.playingToday).map((p) => p.id);
    setConfirmedIds(presentIds);
    setIsFinishOpen(true);
  };

  const finishPeladaSession = async () => {
    const todayStr = new Date().toLocaleDateString('pt-BR');
    const currentMonthStr = new Date().toLocaleString('pt-BR', { month: 'long' });

    const playerStatsForHistory: Record<string | number, SessionPlayerStat> = {};
    peladaPlayers.forEach((p) => {
      if (confirmedIds.includes(p.id)) {
        const sGoals = Number(sessionStats[p.id]?.goals || 0);
        const sAssists = Number(sessionStats[p.id]?.assists || 0);
        playerStatsForHistory[p.id] = {
          name: p.name,
          wins: sessionStats[p.id]?.wins || 0,
          matches: sessionStats[p.id]?.matches || 0,
          ...(!isVolley ? { goals: sGoals, assists: sAssists } : {}),
        };
      }
    });

    const newHistoryItem = {
      id: Date.now(),
      date: todayStr,
      mode: currentPelada.drawMode || 'balanced',
      playerStats: playerStatsForHistory,
      confirmedIds,
    };

    let newMvpRound: MvpVoteRound | null = null;
    const minCandidates = currentPelada.mvpVoteMode === 'single' ? 2 : 4;
    if (currentPelada.mvpVotingEnabled && confirmedIds.length >= minCandidates) {
      newMvpRound = createMvpRoundFromPlayers(currentPelada, peladaPlayers, confirmedIds);
    }

    await updatePelada(currentPelada.id, {
      history: [newHistoryItem, ...(currentPelada.history || [])],
      activeMatch: null,
      draftMatch: null,
      ...(newMvpRound
        ? { mvpRounds: [newMvpRound, ...(currentPelada.mvpRounds || [])] }
        : {}),
    });

    const updatedPlayers = peladaPlayers
      .filter((p) => confirmedIds.includes(p.id))
      .map((p) => {
        const pSess = sessionStats[p.id] || { wins: 0, matches: 0, goals: 0, assists: 0 };
        let debt = Number(p.debt || 0);
        const debtDetails = [...(p.debtDetails || [])];

        if (p.admStatus !== 'adm-isento') {
          let charge = 0;
          if (p.type === 'mensalista' && !p.hasPlayedThisMonth) {
            charge = Number(currentPelada.monthlyFee || 0);
            if (charge > 0) {
              debtDetails.push(`Mensalidade (R$ ${charge.toFixed(2)}): ${currentMonthStr}`);
            }
          } else if (p.type !== 'mensalista') {
            const plan = avulsoPlans.find((pl) => pl.id === p.type);
            if (plan && plan.fee > 0) {
              charge = Number(plan.fee);
              debtDetails.push(`${plan.name} (R$ ${charge.toFixed(2)}): ${todayStr}`);
            }
          }
          debt += charge;
        }

        return {
          ...p,
          wins: Number(p.wins || 0) + pSess.wins,
          matches: Number(p.matches || 0) + pSess.matches,
          ...(!isVolley
            ? {
                goals: Number(p.goals || 0) + Number(pSess.goals || 0),
                assists: Number(p.assists || 0) + Number(pSess.assists || 0),
              }
            : {}),
          debt,
          debtDetails,
          paid: debt === 0,
          hasPlayedThisMonth: true,
        };
      });

    await batchUpdatePlayers(updatedPlayers);

    setIsFinishOpen(false);
    setIsMatchActive(false);
    setTeams([]);
    setSessionStats({});
    setStatsHistory([]);
    setCurrentMatch({ t1: '', t2: '' });

    if (newMvpRound) {
      setCreatedVoteRound(newMvpRound);
      notify('Pelada encerrada! Link de votação gerado 🏆');
    } else {
      notify('Pelada encerrada! Dados salvos e cobranças geradas no Caixa.');
      onGoToTab('ranking');
    }
  };

  const handleSendCreatedVoteViaBot = async () => {
    if (!createdVoteRound || !currentPelada.whatsappJid) return;
    if (isDemoMode) {
      notify('Envio pelo Bot bloqueado no Modo Demo.', 'info');
      return;
    }
    setSendingVoteBot(true);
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
      const url = buildMvpVoteUrl(currentPelada.id, createdVoteRound.id);
      const text = buildMvpShareMessage(currentPelada, createdVoteRound, url);
      const res = await fetch(`${botUrl}/api/bot/send/${currentPelada.id}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ text, groupId: currentPelada.whatsappJid }),
      });
      if (res.ok) {
        notify('Link da votação enviado no grupo via Bot! 🏆');
      } else {
        notify('Não foi possível enviar pelo Bot. Use o botão do WhatsApp.', 'error');
      }
    } catch {
      notify('Erro de rede ao falar com o Bot.', 'error');
    } finally {
      setSendingVoteBot(false);
    }
  };

  const handleShareImage = async () => {
    if (teams.length === 0) return;
    setExportingImg(true);
    try {
      const blob = await exportTeamsAsImage(
        currentPelada.name,
        currentPelada.sport,
        teams,
        false,
        savedTeamNames
      );
      if (!blob) return;

      const file = new File(
        [blob],
        `times-${currentPelada.name.toLowerCase().replace(/\s+/g, '-')}.png`,
        { type: 'image/png' }
      );

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Times — ${currentPelada.name}`,
        });
      } else {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = file.name;
        link.click();
        URL.revokeObjectURL(url);
        notify('Imagem da escalação baixada!');
      }
    } finally {
      setExportingImg(false);
    }
  };

  const handleAddRule = async () => {
    if (!ruleP1 || !ruleP2 || ruleP1 === ruleP2) {
      notify('Selecione dois jogadores diferentes.', 'error');
      return;
    }
    const next = [...incompatibilities, { p1: Number(ruleP1), p2: Number(ruleP2) }];
    await updatePelada(currentPelada.id, { incompatibilities: next });
    setRuleP1('');
    setRuleP2('');
    notify('Regra de separação salva!');
  };

  const handleRemoveRule = async (idx: number) => {
    const next = incompatibilities.filter((_, i) => i !== idx);
    await updatePelada(currentPelada.id, { incompatibilities: next });
    notify('Regra removida.', 'info');
  };

  const firstName = (fullName?: string) =>
    String(fullName || '')
      .trim()
      .split(/\s+/)[0];

  const gridColsClass =
    teams.length === 2
      ? 'grid-cols-2'
      : teams.length === 4
      ? 'grid-cols-2 sm:grid-cols-4'
      : 'grid-cols-3';

  const hasValidMatchup =
    currentMatch.t1 !== '' &&
    currentMatch.t2 !== '' &&
    currentMatch.t1 !== currentMatch.t2;

  return (
    <div className="space-y-4">
      {/* Draw Configuration Card (shown when no active match is running) */}
      {!isMatchActive && (
        <section className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center justify-between sm:justify-start gap-4">
            <div>
              <p className="text-[11px] font-medium text-slate-500">Presentes</p>
              <p className={`font-mono tabular-nums text-lg font-bold ${accentText}`}>
                {activePlayers.length} jog
              </p>
            </div>

            <div className="h-8 w-px bg-slate-200" />

            <div className="flex items-center gap-2">
              <span className="text-[11px] font-medium text-slate-500">Por time:</span>
              <div className="inline-flex items-center rounded-xl bg-slate-100 p-0.5">
                {[4, 5, 6, 7].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setPlayersPerTeam(n)}
                    className={`min-w-[34px] min-h-[34px] rounded-lg font-mono text-xs font-bold transition-colors ${
                      playersPerTeam === n
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setIsRulesOpen(true)}
                className="min-h-[42px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Ban size={14} />
                <span>Regras ({incompatibilities.length})</span>
              </button>
            )}

            {isAdmin && (
              <button
                type="button"
                onClick={handleDraw}
                className={`flex-1 sm:flex-none min-h-[42px] px-4 rounded-xl font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${accentBtn}`}
              >
                <Shuffle size={15} />
                <span>
                  {teams.length > 0
                    ? 'Resortear'
                    : isRandomMode
                    ? 'Sortear Aleatório'
                    : 'Sortear Equilibrado'}
                </span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* Football Keep Goalkeepers Toggle (before match starts) */}
      {!isMatchActive && !isVolley && isAdmin && (
        <div className="bg-white rounded-2xl border border-slate-200/80 px-4 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-slate-900">
              🧤 Manter goleiros fixos
            </p>
            <p className="text-[11px] text-slate-500 leading-snug">
              Com 3+ times e só 2 goleiros, o goleiro do time que sai vai automático para o próximo time.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={keepGoalkeepers}
            onClick={handleToggleKeepGoalkeepers}
            className={`w-12 h-7 rounded-full p-0.5 transition-colors shrink-0 ${
              keepGoalkeepers ? 'bg-emerald-600' : 'bg-slate-300'
            }`}
          >
            <span
              className={`block w-6 h-6 rounded-full bg-white shadow-xs transition-transform ${
                keepGoalkeepers ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      )}

      {/* Drawn Teams & Live Match Section */}
      {teams.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-8 sm:p-10 text-center">
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4 ${accentSoft}`}
          >
            <Shuffle size={26} />
          </div>
          <h3 className="font-display text-xl font-bold text-slate-900">
            Pronto para sortear os times
          </h3>
          <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto leading-relaxed">
            Os times aparecem lado a lado em formato compacto, sem expor notas, para trocar jogadores com 1 toque e usar o celular como placar em quadra.
          </p>
        </div>
      ) : (
        <section className="bg-white rounded-2xl border border-slate-200/80 p-3 sm:p-4 space-y-3.5">
          {/* Header Row */}
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div>
              <h2 className={`font-display text-base font-bold ${accentText}`}>
                Equipes Abertas
              </h2>
              <p className="text-[11px] text-slate-500">
                Toque em dois jogadores para trocar de time instantaneamente.
              </p>
            </div>
            {swapHistory.length > 0 && isAdmin && (
              <button
                type="button"
                onClick={undoSwap}
                className="min-h-[36px] px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <RotateCcw size={13} />
                <span>Desfazer</span>
              </button>
            )}
          </div>

          {/* Ultra-Compact Side-by-Side Teams Board (NO stars, NO rating sums) */}
          <div className="bg-slate-50 rounded-xl border border-slate-200/70 p-2 sm:p-3">
            <div className="flex items-center justify-between mb-2 px-1">
              <span className="font-display text-xs sm:text-sm font-bold text-slate-800 truncate">
                {currentPelada.name}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                {new Date().toLocaleDateString('pt-BR')} · {activePlayers.length} jog
              </span>
            </div>

            <div className={`grid ${gridColsClass} gap-1.5 sm:gap-2.5 text-left`}>
              {teams.map((team, tIdx) => {
                const realCount = team.filter((p) => !p.isGhost).length;
                return (
                  <div
                    key={tIdx}
                    className="bg-white border border-slate-200/80 rounded-xl overflow-hidden"
                  >
                    <div
                      className={`px-2 py-1.5 flex items-center justify-between gap-1 text-white font-display font-bold text-xs ${accentBg}`}
                    >
                      {isAdmin ? (
                        <button
                          type="button"
                          onClick={() => openRenameTeamsSheet(tIdx)}
                          title={`Editar nome de ${getTeamName(tIdx)}`}
                          aria-label={`Editar nome de ${getTeamName(tIdx)}`}
                          className="flex items-center gap-1 min-w-0 text-left hover:opacity-85 transition-opacity"
                        >
                          <span className="truncate">{getTeamHeaderLabel(tIdx)}</span>
                          <Pencil size={11} className="shrink-0 opacity-85" />
                        </button>
                      ) : (
                        <span className="truncate">{getTeamHeaderLabel(tIdx)}</span>
                      )}
                      <span className="font-mono tabular-nums text-[11px] opacity-90 shrink-0">
                        {realCount}
                      </span>
                    </div>

                    <div className="p-1 space-y-0.5">
                      {team.map((slot, pIdx) => {
                        const isSel =
                          selectedSwap?.tIdx === tIdx && selectedSwap?.pIdx === pIdx;

                        if (slot.isGhost) {
                          return (
                            <button
                              key={`${slot.id}_${pIdx}`}
                              type="button"
                              onClick={() => handleTapSlot(tIdx, pIdx)}
                              className={`w-full min-h-[30px] sm:min-h-[34px] px-1.5 rounded-lg flex items-center justify-start transition-colors border ${
                                isSel
                                  ? 'bg-amber-50 border-amber-400'
                                  : 'bg-slate-50 border-transparent hover:border-slate-200'
                              }`}
                            >
                              <span className="text-[10px] sm:text-xs font-medium text-slate-400 truncate">
                                + Vaga
                              </span>
                            </button>
                          );
                        }

                        const pStats = sessionStats[slot.id];

                        return (
                          <button
                            key={`${slot.id}_${pIdx}`}
                            type="button"
                            onClick={() => handleTapSlot(tIdx, pIdx)}
                            className={`w-full min-h-[30px] sm:min-h-[34px] px-1.5 rounded-lg flex items-center justify-between gap-1 transition-colors border ${
                              isSel
                                ? 'bg-amber-100 border-amber-500 ring-1 ring-amber-400'
                                : selectedSwap
                                ? 'bg-white border-transparent hover:bg-blue-50/70'
                                : 'bg-white border-transparent hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-center gap-1 min-w-0 overflow-hidden">
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                  slot.gender === 'F' ? 'bg-rose-400' : 'bg-blue-400'
                                }`}
                              />
                              <span className="text-[11px] sm:text-xs font-semibold text-slate-800 truncate leading-tight">
                                {firstName(slot.name)}
                              </span>
                              {slot.isSpecial &&
                                (isVolley ? (
                                  <span
                                    className="text-[9px] font-mono font-bold text-slate-500 shrink-0"
                                    title="Líbero"
                                  >
                                    L
                                  </span>
                                ) : (
                                  <span
                                    role="img"
                                    aria-label="Goleiro"
                                    className="text-xs leading-none shrink-0"
                                    title="Goleiro"
                                  >
                                    🧤
                                  </span>
                                ))}
                            </div>

                            {isMatchActive && (
                              <span className="inline-flex items-center gap-1 shrink-0 font-mono tabular-nums text-[10px] font-bold">
                                {!isVolley && Number(pStats?.goals || 0) > 0 && (
                                  <span className="text-slate-700" title="Gols hoje">
                                    {pStats?.goals}⚽
                                  </span>
                                )}
                                {!isVolley && Number(pStats?.assists || 0) > 0 && (
                                  <span className="text-blue-700" title="Assistências hoje">
                                    {pStats?.assists}👟
                                  </span>
                                )}
                                <span
                                  className={
                                    pStats && pStats.wins > 0
                                      ? 'text-emerald-700'
                                      : 'text-slate-400'
                                  }
                                >
                                  {pStats?.wins || 0}V
                                </span>
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Floating Swap Indicator Bar */}
          {selectedSwap && teams[selectedSwap.tIdx]?.[selectedSwap.pIdx] && (
            <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 bg-slate-900 text-white pl-4 pr-2 py-2 rounded-full shadow-xl z-50 text-xs font-semibold flex items-center gap-2.5 border border-slate-700">
              <Repeat size={14} className="text-amber-400 shrink-0" />
              <span className="whitespace-nowrap">
                Trocando {firstName(teams[selectedSwap.tIdx][selectedSwap.pIdx].name)}...
              </span>
              <button
                type="button"
                onClick={() => setSelectedSwap(null)}
                aria-label="Cancelar troca"
                className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* Pre-Match Actions OR Active Session Launcher */}
          {!isMatchActive ? (
            <div className="space-y-2.5 pt-1">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleShareImage}
                  disabled={exportingImg}
                  className="flex-1 min-h-[46px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
                >
                  {exportingImg ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Camera size={16} />
                  )}
                  <span>Imagem</span>
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setIsStartModePromptOpen(true)}
                    className="flex-[2] min-h-[46px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Play size={16} />
                    <span>Iniciar Jogos</span>
                  </button>
                )}
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={handleClearDraft}
                  className="w-full py-2 text-xs font-semibold text-slate-400 hover:text-red-600 transition-colors"
                >
                  Apagar sorteio atual
                </button>
              )}
            </div>
          ) : (
            <div className="pt-3 border-t border-dashed border-slate-200 space-y-4">
              {/* Header + Mode Switcher (Placar | Rápido) + Undo */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3
                  className={`font-display text-sm font-bold flex items-center gap-1.5 ${accentText}`}
                >
                  {useScoreboardMode ? <MonitorPlay size={16} /> : <Zap size={16} />}
                  <span>
                    {useScoreboardMode ? 'Próxima Partida (Modo Placar)' : 'Lançamento Rápido'}
                  </span>
                </h3>

                <div className="flex items-center gap-1.5">
                  {isAdmin && (
                    <div className="inline-flex p-0.5 bg-slate-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setUseScoreboardMode(true)}
                        className={`px-2.5 min-h-[32px] rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                          useScoreboardMode
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        Placar
                      </button>
                      <button
                        type="button"
                        onClick={() => setUseScoreboardMode(false)}
                        className={`px-2.5 min-h-[32px] rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                          !useScoreboardMode
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        Rápido
                      </button>
                    </div>
                  )}

                  {statsHistory.length > 0 && isAdmin && (
                    <button
                      type="button"
                      onClick={undoLastMatch}
                      className="min-h-[34px] px-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <RotateCcw size={12} />
                      <span>Desfazer ({statsHistory.length})</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Team 1 X Team 2 Side-by-Side Picker */}
              {isAdmin && (
                <>
                  <div className="flex items-center gap-2.5">
                    <div className="flex-1 flex flex-col gap-1.5">
                      {teams.map((teamData, i) => {
                        const previewNames = teamData
                          .filter((p) => !p.isGhost)
                          .slice(0, 3)
                          .map((p) => firstName(p.name))
                          .join(', ');
                        const active = currentMatch.t1 === i;
                        return (
                          <button
                            key={`t1-${i}`}
                            type="button"
                            onClick={() => selectMatchSide('t1', i)}
                            className={`w-full min-h-[46px] px-2.5 py-1.5 rounded-xl flex flex-col items-center justify-center transition-all border ${
                              active
                                ? `${accentBg} border-transparent text-white shadow-xs`
                                : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                            }`}
                          >
                            <span className="font-display font-bold text-xs truncate max-w-full">
                              {getTeamName(i)}
                            </span>
                            <span
                              className={`text-[10px] truncate w-full text-center ${
                                active ? 'text-white/85' : 'text-slate-400'
                              }`}
                            >
                              {previewNames}
                              {teamData.filter((p) => !p.isGhost).length > 3 ? '...' : ''}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <span className="font-display font-extrabold text-slate-300 text-base shrink-0">
                      X
                    </span>

                    <div className="flex-1 flex flex-col gap-1.5">
                      {teams.map((teamData, i) => {
                        const previewNames = teamData
                          .filter((p) => !p.isGhost)
                          .slice(0, 3)
                          .map((p) => firstName(p.name))
                          .join(', ');
                        const active = currentMatch.t2 === i;
                        return (
                          <button
                            key={`t2-${i}`}
                            type="button"
                            onClick={() => selectMatchSide('t2', i)}
                            className={`w-full min-h-[46px] px-2.5 py-1.5 rounded-xl flex flex-col items-center justify-center transition-all border ${
                              active
                                ? `${accentSecBg} border-transparent text-white shadow-xs`
                                : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                            }`}
                          >
                            <span className="font-display font-bold text-xs truncate max-w-full">
                              {getTeamName(i)}
                            </span>
                            <span
                              className={`text-[10px] truncate w-full text-center ${
                                active ? 'text-white/85' : 'text-slate-400'
                              }`}
                            >
                              {previewNames}
                              {teamData.filter((p) => !p.isGhost).length > 3 ? '...' : ''}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Action Box when 2 teams are picked */}
                  {hasValidMatchup ? (
                    useScoreboardMode ? (
                      <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2.5">
                        <button
                          type="button"
                          onClick={() => setIsScoreboardOpen(true)}
                          className={`w-full min-h-[50px] px-4 rounded-xl font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors shadow-xs ${accentBtn}`}
                        >
                          <MonitorPlay size={18} className="shrink-0" />
                          <span className="truncate">
                            Abrir Placar: {getTeamName(Number(currentMatch.t1))} ×{' '}
                            {getTeamName(Number(currentMatch.t2))}
                          </span>
                        </button>
                        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-slate-500">
                          <span>Ou marcar direto:</span>
                          <button
                            type="button"
                            onClick={() => recordMatchResult(Number(currentMatch.t1))}
                            className="font-semibold text-slate-700 hover:underline"
                          >
                            Venceu {getTeamName(Number(currentMatch.t1))}
                          </button>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => recordMatchResult(Number(currentMatch.t2))}
                            className="font-semibold text-slate-700 hover:underline"
                          >
                            Venceu {getTeamName(Number(currentMatch.t2))}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2.5">
                        <p className="text-xs font-semibold text-slate-600 text-center">
                          Quem venceu {getTeamName(Number(currentMatch.t1))} ×{' '}
                          {getTeamName(Number(currentMatch.t2))}?
                        </p>
                        <div
                          className={`grid ${!isVolley ? 'grid-cols-3' : 'grid-cols-2'} gap-2`}
                        >
                          <button
                            type="button"
                            onClick={() => recordMatchResult(Number(currentMatch.t1))}
                            className={`min-h-[46px] px-3 rounded-xl font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors ${accentBtn}`}
                          >
                            <Trophy size={14} className="shrink-0" />
                            <span className="truncate">
                              Venceu {getTeamName(Number(currentMatch.t1))}
                            </span>
                          </button>
                          {!isVolley && (
                            <button
                              type="button"
                              onClick={() => recordMatchResult(null)}
                              className="min-h-[46px] px-3 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs"
                            >
                              Empate
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => recordMatchResult(Number(currentMatch.t2))}
                            className={`min-h-[46px] px-3 rounded-xl font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors ${accentBtn}`}
                          >
                            <Trophy size={14} className="shrink-0" />
                            <span className="truncate">
                              Venceu {getTeamName(Number(currentMatch.t2))}
                            </span>
                          </button>
                        </div>
                      </div>
                    )
                  ) : (
                    <p className="text-xs text-slate-400 text-center">
                      {useScoreboardMode
                        ? 'Escolha os dois times acima para abrir o placar em tela cheia.'
                        : 'Toque nos dois times que estão jogando para marcar a vitória.'}
                    </p>
                  )}

                  {/* Football Goals & Assists Quick Launcher + Keep Goalkeepers Toggle */}
                  {!isVolley && (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => {
                          setGoalsSheetScope(hasValidMatchup ? 'match' : 'all');
                          setIsGoalsSheetOpen(true);
                        }}
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors"
                      >
                        <span>⚽ Marcar Gols e Assistências</span>
                        {(() => {
                          const totalG = Object.values(sessionStats).reduce(
                            (acc, s) => acc + Number(s.goals || 0),
                            0
                          );
                          const totalA = Object.values(sessionStats).reduce(
                            (acc, s) => acc + Number(s.assists || 0),
                            0
                          );
                          return totalG > 0 || totalA > 0 ? (
                            <span className="font-mono text-[11px] text-emerald-700">
                              ({totalG}⚽ · {totalA}👟)
                            </span>
                          ) : null;
                        })()}
                      </button>

                      {teams.length >= 3 && (
                        <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-800">
                              🧤 Manter goleiros fixos
                            </p>
                            <p className="text-[10px] text-slate-500">
                              Puxa o goleiro automático para o time que entra sem goleiro
                            </p>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={keepGoalkeepers}
                            onClick={handleToggleKeepGoalkeepers}
                            className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                              keepGoalkeepers ? 'bg-emerald-600' : 'bg-slate-300'
                            }`}
                          >
                            <span
                              className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                                keepGoalkeepers ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Footer Actions */}
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleShareImage}
                      disabled={exportingImg}
                      aria-label="Baixar imagem dos times"
                      className="min-w-[48px] min-h-[46px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center disabled:opacity-60"
                    >
                      {exportingImg ? (
                        <Loader2 size={17} className="animate-spin" />
                      ) : (
                        <Camera size={17} />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={openFinishSheet}
                      className="flex-1 min-h-[46px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm inline-flex items-center justify-center gap-2"
                    >
                      <CheckCircle2 size={17} />
                      <span>Encerrar e Salvar</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleCancelAll}
                    className="w-full py-1.5 text-xs font-semibold text-slate-400 hover:text-red-600 transition-colors"
                  >
                    Cancelar Tudo (Sair do Jogo)
                  </button>
                </>
              )}
            </div>
          )}
        </section>
      )}

      {/* Choice Sheet when clicking "Iniciar Jogos": Modo Placar vs Modo Rápido */}
      <BottomSheet
        open={isStartModePromptOpen}
        onClose={() => setIsStartModePromptOpen(false)}
        title="Começar em Modo Placar?"
        subtitle="Você pode alternar entre os dois modos a qualquer momento"
      >
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => confirmStartSession(true)}
            className="w-full p-4 rounded-2xl border-2 border-blue-600 bg-blue-50/70 hover:bg-blue-50 text-left flex items-start gap-3.5 transition-colors"
          >
            <div className="w-11 h-11 rounded-xl bg-blue-700 text-white flex items-center justify-center shrink-0">
              <MonitorPlay size={22} />
            </div>
            <div className="min-w-0">
              <p className="font-display text-base font-bold text-slate-900">
                Sim, usar Modo Placar no Celular
              </p>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                A cada partida o celular vira um placar gigante em tela cheia (15 pts vai a 2, 15 direto, 25 pts ou livre). Ao tocar em &ldquo;Acabou&rdquo;, registra a vitória e volta pros times.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => confirmStartSession(false)}
            className="w-full p-4 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 text-left flex items-start gap-3.5 transition-colors"
          >
            <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
              <Zap size={22} />
            </div>
            <div className="min-w-0">
              <p className="font-display text-base font-bold text-slate-900">
                Não, apenas Modo Rápido
              </p>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                Escolhe Time × Time na tela e marca o vencedor diretamente em um toque, sem contador de pontos.
              </p>
            </div>
          </button>
        </div>
      </BottomSheet>

      {/* Fullscreen Interactive Scoreboard */}
      {hasValidMatchup && (
        <FullscreenScoreboard
          open={isScoreboardOpen}
          isVolley={isVolley}
          team1Idx={Number(currentMatch.t1)}
          team2Idx={Number(currentMatch.t2)}
          team1Name={getTeamName(Number(currentMatch.t1))}
          team2Name={getTeamName(Number(currentMatch.t2))}
          team1Players={teams[Number(currentMatch.t1)] || []}
          team2Players={teams[Number(currentMatch.t2)] || []}
          onCloseWithoutSaving={() => setIsScoreboardOpen(false)}
          onFinishMatch={(winnerIdx, finalScore, playerStatsDelta) =>
            recordMatchResult(winnerIdx, finalScore, playerStatsDelta)
          }
        />
      )}

      {/* Football Goals & Assists BottomSheet */}
      {!isVolley && (
        <BottomSheet
          open={isGoalsSheetOpen}
          onClose={() => setIsGoalsSheetOpen(false)}
          title="⚽ Gols e Assistências"
          subtitle="As marcações somam automaticamente no ranking do futebol"
          footer={
            <button
              type="button"
              onClick={() => setIsGoalsSheetOpen(false)}
              className={`w-full min-h-[46px] rounded-xl font-semibold text-sm ${accentBtn}`}
            >
              Concluir
            </button>
          }
        >
          <div className="space-y-4">
            {hasValidMatchup && (
              <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setGoalsSheetScope('match')}
                  className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                    goalsSheetScope === 'match'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  Jogo atual
                </button>
                <button
                  type="button"
                  onClick={() => setGoalsSheetScope('all')}
                  className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                    goalsSheetScope === 'all'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  Todos os times
                </button>
              </div>
            )}

            {(goalsSheetScope === 'match' && hasValidMatchup
              ? [Number(currentMatch.t1), Number(currentMatch.t2)]
              : teams.map((_, idx) => idx)
            ).map((tIdx) => {
              const teamSlots = (teams[tIdx] || []).filter((p) => !p.isGhost);
              if (teamSlots.length === 0) return null;
              return (
                <div key={`ga-team-${tIdx}`} className="space-y-1.5">
                  <p className="text-xs font-bold text-emerald-800 px-1">
                    {getTeamName(tIdx)}
                  </p>
                  <div className="bg-slate-50 rounded-2xl border border-slate-200/80 divide-y divide-slate-200/60 overflow-hidden">
                    {teamSlots.map((slot) => {
                      const g = Number(sessionStats[slot.id]?.goals || 0);
                      const a = Number(sessionStats[slot.id]?.assists || 0);
                      return (
                        <div
                          key={`ga-p-${slot.id}`}
                          className="px-3 py-2.5 flex items-center justify-between gap-2 bg-white"
                        >
                          <span className="text-sm font-semibold text-slate-900 truncate min-w-0 flex-1">
                            {slot.name}
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            {/* Goals stepper */}
                            <div className="flex items-center bg-slate-100 rounded-xl p-0.5">
                              <button
                                type="button"
                                onClick={() => adjustPlayerGoalAssist(slot, 'goals', -1)}
                                disabled={g === 0}
                                aria-label={`Remover gol de ${slot.name}`}
                                className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 hover:bg-white disabled:opacity-30"
                              >
                                <Minus size={13} />
                              </button>
                              <span className="min-w-[34px] text-center font-mono tabular-nums text-xs font-bold text-slate-900">
                                ⚽{g}
                              </span>
                              <button
                                type="button"
                                onClick={() => adjustPlayerGoalAssist(slot, 'goals', 1)}
                                aria-label={`Adicionar gol para ${slot.name}`}
                                className="w-7 h-7 rounded-lg flex items-center justify-center text-emerald-700 hover:bg-white"
                              >
                                <Plus size={13} />
                              </button>
                            </div>

                            {/* Assists stepper */}
                            <div className="flex items-center bg-slate-100 rounded-xl p-0.5">
                              <button
                                type="button"
                                onClick={() => adjustPlayerGoalAssist(slot, 'assists', -1)}
                                disabled={a === 0}
                                aria-label={`Remover assistência de ${slot.name}`}
                                className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 hover:bg-white disabled:opacity-30"
                              >
                                <Minus size={13} />
                              </button>
                              <span className="min-w-[34px] text-center font-mono tabular-nums text-xs font-bold text-blue-800">
                                👟{a}
                              </span>
                              <button
                                type="button"
                                onClick={() => adjustPlayerGoalAssist(slot, 'assists', 1)}
                                aria-label={`Adicionar assistência para ${slot.name}`}
                                className="w-7 h-7 rounded-lg flex items-center justify-center text-blue-700 hover:bg-white"
                              >
                                <Plus size={13} />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </BottomSheet>
      )}

      {/* Rename Teams BottomSheet */}
      <BottomSheet
        open={isRenameTeamsOpen}
        onClose={() => setIsRenameTeamsOpen(false)}
        title="Nomear Times"
        subtitle="Deixe em branco para usar Time 1, Time 2..."
        footer={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetTeamNames}
              className="min-h-[46px] px-3.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold text-xs whitespace-nowrap"
            >
              Padrão
            </button>
            <button
              type="submit"
              form="rename-teams-form"
              className={`flex-1 min-h-[46px] rounded-xl font-semibold text-sm transition-colors ${accentBtn}`}
            >
              Salvar Nomes
            </button>
          </div>
        }
      >
        <form id="rename-teams-form" onSubmit={handleSaveTeamNames} className="space-y-3">
          {teams.map((teamData, idx) => {
            const preview = teamData
              .filter((p) => !p.isGhost)
              .slice(0, 4)
              .map((p) => firstName(p.name))
              .join(', ');
            return (
              <div key={idx}>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Time {idx + 1}
                  </label>
                  {preview && (
                    <span className="text-[11px] text-slate-400 truncate max-w-[65%]">
                      {preview}
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  autoFocus={idx === focusedTeamIdx}
                  maxLength={24}
                  placeholder={`Time ${idx + 1} (ex: Colete Azul, Os Bravos...)`}
                  value={draftTeamNames[idx] || ''}
                  onChange={(e) => {
                    const next = [...draftTeamNames];
                    next[idx] = e.target.value;
                    setDraftTeamNames(next);
                  }}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600"
                />
              </div>
            );
          })}
        </form>
      </BottomSheet>

      {/* Incompatibility Rules BottomSheet */}
      <BottomSheet
        open={isRulesOpen}
        onClose={() => setIsRulesOpen(false)}
        title="Regras de Separação"
        subtitle="Evita que dois jogadores caiam no mesmo time no sorteio"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <select
              value={ruleP1}
              onChange={(e) => setRuleP1(e.target.value)}
              className="min-h-[46px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
            >
              <option value="">Jogador 1...</option>
              {peladaPlayers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <select
              value={ruleP2}
              onChange={(e) => setRuleP2(e.target.value)}
              className="min-h-[46px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
            >
              <option value="">Jogador 2...</option>
              {peladaPlayers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={handleAddRule}
            className={`w-full min-h-[46px] rounded-xl font-semibold text-sm ${accentBtn}`}
          >
            Adicionar Regra
          </button>

          <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2">
            {incompatibilities.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4">
                Nenhuma regra configurada.
              </p>
            ) : (
              incompatibilities.map((rule, idx) => {
                const n1 =
                  peladaPlayers.find((p) => Number(p.id) === Number(rule.p1))?.name || 'Jogador';
                const n2 =
                  peladaPlayers.find((p) => Number(p.id) === Number(rule.p2))?.name || 'Jogador';
                return (
                  <div key={idx} className="flex items-center justify-between py-2.5 text-sm">
                    <span className="text-slate-800 font-medium">
                      {n1} <span className="text-slate-400">×</span> {n2}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveRule(idx)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </BottomSheet>

      {/* Finish Match & Presence Confirmation BottomSheet */}
      <BottomSheet
        open={isFinishOpen}
        onClose={() => setIsFinishOpen(false)}
        title="Confirmar Presenças e Encerrar"
        subtitle="Apenas os marcados entrarão no Histórico e no Caixa"
        footer={
          <button
            type="button"
            onClick={() =>
              askConfirm({
                title: 'Encerrar pelada de hoje?',
                message: `Serão salvos os resultados de ${confirmedIds.length} jogadores e geradas as cobranças pendentes no Caixa.`,
                confirmLabel: 'Encerrar e Salvar',
                onConfirm: finishPeladaSession,
              })
            }
            className="w-full min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm flex items-center justify-center gap-2"
          >
            <CheckCircle2 size={18} />
            <span>Gravar no Histórico ({confirmedIds.length} presentes)</span>
          </button>
        }
      >
        <div className="divide-y divide-slate-100">
          {peladaPlayers.map((p) => {
            const checked = confirmedIds.includes(p.id);
            const st = sessionStats[p.id];
            return (
              <button
                key={p.id}
                type="button"
                onClick={() =>
                  setConfirmedIds((prev) =>
                    prev.includes(p.id) ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                  )
                }
                className="w-full min-h-[48px] py-2.5 flex items-center justify-between text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ${
                      checked
                        ? 'bg-emerald-700 border-emerald-700 text-white'
                        : 'border-slate-300 text-transparent'
                    }`}
                  >
                    <Check size={14} strokeWidth={3} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{p.name}</p>
                    <p className="text-xs text-slate-500">
                      {p.type === 'mensalista' ? 'Mensalista' : 'Avulso'}
                      {st ? ` · ${st.wins}V em ${st.matches}J` : ''}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </BottomSheet>

      {/* Post-Finish MVP Vote Link Ready BottomSheet */}
      <BottomSheet
        open={Boolean(createdVoteRound)}
        onClose={() => {
          setCreatedVoteRound(null);
          onGoToTab('craque');
        }}
        title={`🏆 Votação Aberta: ${getMvpAwardTitle(currentPelada.sport)}`}
        subtitle="Pelada encerrada! Envie o link no grupo para os mensalistas votarem no Top 3"
        footer={
          <button
            type="button"
            onClick={() => {
              setCreatedVoteRound(null);
              onGoToTab('craque');
            }}
            className="w-full min-h-[46px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm"
          >
            Ir para a aba Craque
          </button>
        }
      >
        {createdVoteRound && (() => {
          const voteUrl = buildMvpVoteUrl(currentPelada.id, createdVoteRound.id);
          const shareText = buildMvpShareMessage(currentPelada, createdVoteRound, voteUrl);
          return (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-700 break-all">
                {voteUrl}
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {currentPelada.whatsappJid && (
                  <button
                    type="button"
                    disabled={sendingVoteBot}
                    onClick={handleSendCreatedVoteViaBot}
                    className={`w-full min-h-[48px] rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 ${accentBtn}`}
                  >
                    <Send size={16} />
                    <span>
                      {sendingVoteBot ? 'Enviando pelo Bot...' : 'Disparar Link no Grupo via Bot'}
                    </span>
                  </button>
                )}

                <a
                  href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  <MessageSquare size={16} />
                  <span>Enviar no WhatsApp</span>
                </a>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(shareText);
                      notify('Mensagem com link copiada!');
                    }}
                    className="min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <Copy size={14} />
                    <span>Copiar Mensagem</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const rid = createdVoteRound.id;
                      setCreatedVoteRound(null);
                      window.location.hash = `#votar/${currentPelada.id}/${rid}`;
                    }}
                    className="min-h-[44px] rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink size={14} />
                    <span>Abrir Votação</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      </BottomSheet>
    </div>
  );
};
