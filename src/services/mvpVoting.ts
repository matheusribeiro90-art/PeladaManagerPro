import { doc, getDoc, runTransaction } from 'firebase/firestore';
import { APP_ID, db } from './firebase';
import type {
  MvpPointsConfig,
  MvpVoteEntry,
  MvpVoteRound,
  Pelada,
  Player,
} from '../types/pelada';

export const DEFAULT_MVP_POINTS: MvpPointsConfig = {
  first: 20,
  second: 18,
  third: 15,
};

const DEVICE_STORAGE_KEY = 'pelada_mvp_device_id';
const DEVICE_COOKIE_NAME = 'pelada_mvp_did';

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function writeCookie(name: string, value: string, days = 365): void {
  if (typeof document === 'undefined') return;
  const expires = new Date(Date.now() + days * 86400 * 1000).toUTCString();
  document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
}

/**
 * Generates and persists a stable device identifier across localStorage + cookie,
 * combined with lightweight browser characteristics so the same phone cannot vote twice
 * in the same round even if picking another player's name.
 */
export function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return 'server';
  let stored = localStorage.getItem(DEVICE_STORAGE_KEY) || readCookie(DEVICE_COOKIE_NAME);
  if (!stored) {
    const rand =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'br';
    const screenSig = `${window.screen?.width || 0}x${window.screen?.height || 0}`;
    stored = `dev_${rand}_${screenSig}_${tz.slice(0, 12).replace(/[^a-zA-Z0-9]/g, '')}`;
  }
  try {
    localStorage.setItem(DEVICE_STORAGE_KEY, stored);
  } catch {
    // ignore storage quota errors
  }
  writeCookie(DEVICE_COOKIE_NAME, stored, 365);
  return stored;
}

export function getLocalVotedMarker(roundId: number): string | null {
  if (typeof window === 'undefined') return null;
  const key = `pelada_mvp_voted_${roundId}`;
  return localStorage.getItem(key) || readCookie(key);
}

export function setLocalVotedMarker(roundId: number, voterName: string): void {
  if (typeof window === 'undefined') return;
  const key = `pelada_mvp_voted_${roundId}`;
  try {
    localStorage.setItem(key, voterName);
  } catch {
    // ignore storage quota errors
  }
  writeCookie(key, voterName, 90);
}

export function getMvpAwardTitle(sport?: string): string {
  return String(sport || 'volei').toLowerCase() === 'volei'
    ? 'Melhor em Quadra'
    : 'Melhor em Campo';
}

export function buildMvpVoteUrl(peladaId: number, roundId: number): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/#votar/${peladaId}/${roundId}`;
}

export function isMvpRoundClosed(round: MvpVoteRound, now = Date.now()): boolean {
  if (round.status === 'closed') return true;
  if (typeof round.closesAt === 'number' && round.closesAt > 0 && now >= round.closesAt) {
    return true;
  }
  return false;
}

export function formatMvpCloseDeadline(closesAt?: number | null, now = Date.now()): string | null {
  if (!closesAt || closesAt <= 0) return null;
  const diffMs = closesAt - now;
  const dt = new Date(closesAt);
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const hh = String(dt.getHours()).padStart(2, '0');
  const min = String(dt.getMinutes()).padStart(2, '0');

  if (diffMs <= 0) {
    return `Encerrada automaticamente em ${dd}/${mm} às ${hh}:${min}`;
  }

  const totalMins = Math.ceil(diffMs / 60000);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  const remaining =
    hours >= 1
      ? mins > 0
        ? `${hours}h ${mins}min`
        : `${hours}h`
      : `${Math.max(1, mins)}min`;

  return `Fecha em ${remaining} (${dd}/${mm} às ${hh}:${min})`;
}

export function buildMvpShareMessage(
  pelada: Pelada,
  round: MvpVoteRound,
  voteUrl: string
): string {
  const title = getMvpAwardTitle(pelada.sport);
  const sportEmoji = pelada.sport === 'volei' ? '🏐' : '⚽';
  const pts = round.pointsConfig || DEFAULT_MVP_POINTS;
  const isSingle = round.voteMode === 'single';

  const ruleLines = isSingle
    ? [`Mensalistas, votem no *Melhor do Dia* (cada voto vale *${pts.first} ${pts.first === 1 ? 'pt' : 'pts'}*):`]
    : [
        `Mensalistas, votem no *Top 3* de hoje:`,
        `🥇 1º lugar: *${pts.first} pts*`,
        `🥈 2º lugar: *${pts.second} pts*`,
        `🥉 3º lugar: *${pts.third} pts*`,
      ];

  let deadlineLine: string | null = null;
  if (round.closesAt && round.closesAt > 0) {
    const dt = new Date(round.closesAt);
    const dd = String(dt.getDate()).padStart(2, '0');
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const hh = String(dt.getHours()).padStart(2, '0');
    const min = String(dt.getMinutes()).padStart(2, '0');
    deadlineLine = `⏳ _Encerra automaticamente em ${dd}/${mm} às ${hh}:${min}_`;
  }

  return [
    `🏆 *Votação: ${title}* ${sportEmoji}`,
    `*${pelada.name}* — ${round.date}`,
    ``,
    ...ruleLines,
    ``,
    `👉 Clique para votar:`,
    voteUrl,
    ...(deadlineLine ? [``, deadlineLine] : []),
    ``,
    `_(1 voto por celular · todos que jogaram hoje concorrem!)_`,
  ].join('\n');
}

export function createMvpRoundFromPlayers(
  pelada: Pelada,
  peladaPlayers: Player[],
  candidateIds: number[]
): MvpVoteRound {
  const now = Date.now();
  const todayStr = new Date(now).toLocaleDateString('pt-BR');
  const candidateSet = new Set(candidateIds.map(Number));
  const candidates = peladaPlayers
    .filter((p) => candidateSet.has(Number(p.id)))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    .map((p) => ({ id: p.id, name: p.name, type: p.type }));

  const eligibleVoters = peladaPlayers
    .filter((p) => p.type === 'mensalista')
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    .map((p) => ({ id: p.id, name: p.name, type: p.type }));

  const autoCloseHours = Number(pelada.mvpAutoCloseHours || 0);
  const closesAt = autoCloseHours > 0 ? now + autoCloseHours * 3600 * 1000 : null;

  return {
    id: now,
    date: todayStr,
    status: 'open',
    voteMode: pelada.mvpVoteMode || 'top3',
    candidates,
    eligibleVoters,
    pointsConfig: pelada.mvpPointsConfig || { ...DEFAULT_MVP_POINTS },
    votes: [],
    createdAt: now,
    closesAt,
  };
}

export interface MvpStandingRow {
  playerId: number;
  name: string;
  points: number;
  firsts: number;
  seconds: number;
  thirds: number;
  totalVotes: number;
  roundWins?: number;
}

export function computeRoundStandings(round: MvpVoteRound): MvpStandingRow[] {
  const pts = round.pointsConfig || DEFAULT_MVP_POINTS;
  const map = new Map<number, MvpStandingRow>();

  round.candidates.forEach((c) => {
    map.set(Number(c.id), {
      playerId: Number(c.id),
      name: c.name,
      points: 0,
      firsts: 0,
      seconds: 0,
      thirds: 0,
      totalVotes: 0,
    });
  });

  const ensureRow = (id: number) => {
    let row = map.get(id);
    if (!row) {
      row = {
        playerId: id,
        name: `Jogador #${id}`,
        points: 0,
        firsts: 0,
        seconds: 0,
        thirds: 0,
        totalVotes: 0,
      };
      map.set(id, row);
    }
    return row;
  };

  (round.votes || []).forEach((v) => {
    const r1 = ensureRow(Number(v.firstId));
    r1.points += pts.first;
    r1.firsts += 1;
    r1.totalVotes += 1;

    if (v.secondId !== undefined && v.secondId !== null) {
      const r2 = ensureRow(Number(v.secondId));
      r2.points += pts.second;
      r2.seconds += 1;
      r2.totalVotes += 1;
    }

    if (v.thirdId !== undefined && v.thirdId !== null) {
      const r3 = ensureRow(Number(v.thirdId));
      r3.points += pts.third;
      r3.thirds += 1;
      r3.totalVotes += 1;
    }
  });

  return Array.from(map.values())
    .filter((r) => r.points > 0)
    .sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.firsts !== a.firsts) return b.firsts - a.firsts;
      if (b.seconds !== a.seconds) return b.seconds - a.seconds;
      return b.totalVotes - a.totalVotes;
    });
}

export function computeSeasonMvpStandings(rounds: MvpVoteRound[]): MvpStandingRow[] {
  const season = new Map<number, MvpStandingRow>();

  rounds.forEach((round) => {
    const roundRows = computeRoundStandings(round);
    const winnerId = roundRows.length > 0 && round.votes.length > 0 ? roundRows[0].playerId : null;

    roundRows.forEach((r) => {
      const existing = season.get(r.playerId) || {
        playerId: r.playerId,
        name: r.name,
        points: 0,
        firsts: 0,
        seconds: 0,
        thirds: 0,
        totalVotes: 0,
        roundWins: 0,
      };
      existing.points += r.points;
      existing.firsts += r.firsts;
      existing.seconds += r.seconds;
      existing.thirds += r.thirds;
      existing.totalVotes += r.totalVotes;
      if (winnerId === r.playerId && isMvpRoundClosed(round)) {
        existing.roundWins = (existing.roundWins || 0) + 1;
      }
      season.set(r.playerId, existing);
    });
  });

  return Array.from(season.values()).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.firsts !== a.firsts) return b.firsts - a.firsts;
    if (b.seconds !== a.seconds) return b.seconds - a.seconds;
    return b.totalVotes - a.totalVotes;
  });
}

export function buildRoundResultWhatsAppText(pelada: Pelada, round: MvpVoteRound): string {
  const title = getMvpAwardTitle(pelada.sport);
  const standings = computeRoundStandings(round);
  if (standings.length === 0) return '';

  const medals = ['🥇', '🥈', '🥉'];
  const lines = [
    `🏆 *Resultado: ${title}*`,
    `*${pelada.name}* — ${round.date}`,
    `_${round.votes.length} votos registrados_`,
    ``,
  ];

  standings.slice(0, 6).forEach((row, idx) => {
    const prefix = idx < 3 ? medals[idx] : `${idx + 1}º`;
    lines.push(`${prefix} *${row.name}* — ${row.points} pts`);
  });

  return lines.join('\n');
}

export async function fetchPublicPeladaForVoting(peladaId: number): Promise<Pelada | null> {
  const ref = doc(db, 'artifacts', APP_ID, 'public', 'data', 'peladas', String(peladaId));
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return snap.data() as Pelada;
}

/**
 * Atomically records a single vote in Firestore using runTransaction so
 * concurrent voters never overwrite each other and duplicate device/voter
 * attempts are rejected server-side.
 */
export async function submitPublicMvpVote(
  peladaId: number,
  roundId: number,
  entry: MvpVoteEntry
): Promise<{ ok: true; updatedRound: MvpVoteRound } | { ok: false; reason: string }> {
  const ref = doc(db, 'artifacts', APP_ID, 'public', 'data', 'peladas', String(peladaId));
  let resultingRound: MvpVoteRound | null = null;

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        throw new Error('PELADA_NOT_FOUND');
      }
      const pelada = snap.data() as Pelada;
      const rounds = [...(pelada.mvpRounds || [])];
      const idx = rounds.findIndex((r) => Number(r.id) === Number(roundId));
      if (idx === -1) {
        throw new Error('ROUND_NOT_FOUND');
      }
      const round = rounds[idx];
      if (isMvpRoundClosed(round)) {
        throw new Error(round.status === 'closed' ? 'ROUND_CLOSED' : 'ROUND_EXPIRED');
      }
      const existingVotes = round.votes || [];
      if (existingVotes.some((v) => Number(v.voterId) === Number(entry.voterId))) {
        throw new Error('VOTER_ALREADY_VOTED');
      }
      if (existingVotes.some((v) => v.deviceId === entry.deviceId)) {
        throw new Error('DEVICE_ALREADY_VOTED');
      }

      const updatedRound: MvpVoteRound = {
        ...round,
        votes: [...existingVotes, entry],
      };
      rounds[idx] = updatedRound;
      resultingRound = updatedRound;
      tx.set(ref, { mvpRounds: rounds }, { merge: true });
    });

    setLocalVotedMarker(roundId, entry.voterName);
    return { ok: true, updatedRound: resultingRound! };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'ROUND_CLOSED') {
      return { ok: false, reason: 'Esta votação já foi encerrada pelo organizador.' };
    }
    if (msg === 'ROUND_EXPIRED') {
      return { ok: false, reason: 'O prazo desta votação já terminou e ela foi encerrada automaticamente.' };
    }
    if (msg === 'VOTER_ALREADY_VOTED') {
      return { ok: false, reason: 'Este mensalista já registrou o voto nesta rodada.' };
    }
    if (msg === 'DEVICE_ALREADY_VOTED') {
      setLocalVotedMarker(roundId, entry.voterName);
      return {
        ok: false,
        reason: 'Este celular já registrou um voto nesta rodada. Cada dispositivo pode votar apenas 1 vez.',
      };
    }
    if (msg === 'ROUND_NOT_FOUND' || msg === 'PELADA_NOT_FOUND') {
      return { ok: false, reason: 'Rodada de votação não encontrada.' };
    }
    return {
      ok: false,
      reason: 'Não foi possível salvar seu voto agora. Verifique sua conexão ou as permissões do banco.',
    };
  }
}
