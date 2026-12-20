export type SportType = 'volei' | 'futebol';
export type DrawMode = 'balanced' | 'random';
export type GenderType = 'M' | 'F';
export type AdmStatus = 'normal' | 'adm-isento';

export interface AvulsoPlan {
  id: string;
  name: string;
  fee: number;
}

export interface IncompatibilityRule {
  p1: number | string;
  p2: number | string;
}

export interface ExpenseItem {
  id: number;
  description?: string;
  desc?: string;
  value?: number;
  amount?: number;
  type?: 'in' | 'out';
  date?: string;
}

export interface PaymentLogItem {
  id: number;
  playerId?: number;
  playerName: string;
  amount: number;
  date: string;
  mode?: 'pay' | 'refund' | 'add' | 'set';
  method?: string;
  details?: string;
  detailsPaid?: string[];
  type?: string;
}

export interface SessionPlayerStat {
  name: string;
  wins: number;
  matches: number;
  goals?: number;
  assists?: number;
}

export interface MatchHistoryItem {
  id: number;
  date: string;
  mode: DrawMode;
  playerStats: Record<string | number, SessionPlayerStat>;
  confirmedIds: Array<number | string>;
}

export interface PeladaEvent {
  isActive?: boolean;
  name?: string;
  description?: string;
  date?: string;
  isoDate?: string;
  hasFeeMen?: boolean;
  hasFeeAv?: boolean;
  feeMen?: number;
  feeAv?: number;
}

export type MvpVoteMode = 'single' | 'top3';

export interface MvpParticipant {
  id: number;
  name: string;
  type?: string;
}

export interface MvpVoteEntry {
  voterId: number;
  voterName: string;
  firstId: number;
  secondId?: number | null;
  thirdId?: number | null;
  deviceId: string;
  createdAt: number;
}

export interface MvpPointsConfig {
  first: number;
  second: number;
  third: number;
}

export interface MvpVoteRound {
  id: number;
  date: string;
  status: 'open' | 'closed';
  voteMode?: MvpVoteMode;
  candidates: MvpParticipant[];
  eligibleVoters: MvpParticipant[];
  pointsConfig: MvpPointsConfig;
  votes: MvpVoteEntry[];
  createdAt: number;
  closesAt?: number | null;
}

export interface TeamPlayerSlot {
  id: number | string;
  name: string;
  rating?: number;
  gender?: GenderType;
  isSpecial?: boolean;
  type?: string;
  isGhost?: boolean;
}

export interface ActiveMatchState {
  teams?: TeamPlayerSlot[][];
  currentMatch?: { t1: number | ''; t2: number | '' };
  sessionPlayerStats?: Record<string | number, SessionPlayerStat>;
  updatedAt?: number;
}

export interface Pelada {
  id: number;
  name: string;
  sport: SportType;
  ownerId: string;
  members: string[];
  admins: string[];
  inviteCode: string;
  adminCode: string;
  drawMode?: DrawMode;
  gameDay?: number;
  startTime?: string;
  endTime?: string;
  location?: string;
  court?: string;
  maxPlayers?: number;
  currentCash?: number;
  monthlyFee?: number;
  sessionFee?: number;
  sessionFee2h?: number;
  sessionFee3h?: number;
  hasTwoAvulsos?: boolean;
  avulsoPlans?: AvulsoPlan[];
  paymentMethod?: string;
  dropoutPenaltyActive?: boolean;
  dropoutPenaltyHours?: number;
  dropoutPenaltyFee?: number;
  gkPenaltyActive?: boolean;
  gkPenaltyHours?: number;
  gkPenaltyFee?: number;
  incompatibilities?: IncompatibilityRule[];
  expenses?: ExpenseItem[];
  paymentLog?: PaymentLogItem[];
  history?: MatchHistoryItem[];
  activeMatch?: ActiveMatchState | null;
  draftMatch?: { teams?: TeamPlayerSlot[][]; updatedAt?: number } | null;
  teamNames?: string[];
  keepGoalkeepers?: boolean;
  event?: PeladaEvent;
  whatsappJid?: string;
  botSendTime?: string;
  botDaysWeekly?: number;
  botDaysRenewal?: number;
  mvpVotingEnabled?: boolean;
  mvpVoteMode?: MvpVoteMode;
  mvpAutoCloseHours?: number | null;
  mvpPointsConfig?: MvpPointsConfig;
  mvpRounds?: MvpVoteRound[];
}

export interface Player {
  id: number;
  peladaId: number;
  name: string;
  type: string; // 'mensalista' or AvulsoPlan.id
  rating: number;
  gender: GenderType;
  isSpecial?: boolean; // Líbero (Vôlei) or Goleiro (Futebol)
  admStatus?: AdmStatus;
  playingToday?: boolean;
  hasPlayedThisMonth?: boolean;
  debt?: number;
  debtDetails?: string[];
  paid?: boolean;
  wins?: number;
  matches?: number;
  goals?: number;
  assists?: number;
}

export interface AppUser {
  uid: string;
  email: string;
  displayName?: string;
  isDemo?: boolean;
}

export type ManageTab = 'jogadores' | 'times' | 'financeiro' | 'ranking' | 'craque' | 'comunicacao';

export interface ToastMessage {
  id: string;
  message: string;
  variant: 'success' | 'error' | 'info';
}

export const DAYS_OF_WEEK = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
] as const;

export function getAvulsoPlans(pelada?: Pelada | null): AvulsoPlan[] {
  if (!pelada) return [];
  if (pelada.avulsoPlans && pelada.avulsoPlans.length > 0) {
    return pelada.avulsoPlans;
  }
  if (pelada.hasTwoAvulsos) {
    return [
      { id: 'avulso2h', name: 'Avulso 2H', fee: Number(pelada.sessionFee2h || 0) },
      { id: 'avulso3h', name: 'Avulso 3H', fee: Number(pelada.sessionFee3h || 0) },
    ];
  }
  return [
    {
      id: 'avulso',
      name: 'Avulso',
      fee: Number(pelada.sessionFee || pelada.sessionFee2h || 0),
    },
  ];
}

export function getNextDayOfWeek(dayOfWeek: number): string {
  const today = new Date();
  const currentDay = today.getDay();
  let daysUntilNext = dayOfWeek - currentDay;
  if (daysUntilNext <= 0) {
    daysUntilNext += 7;
  }
  const nextDate = new Date(today);
  nextDate.setDate(today.getDate() + daysUntilNext);
  const day = String(nextDate.getDate()).padStart(2, '0');
  const month = String(nextDate.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}`;
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(value || 0));
}

export function generateInviteCode(length = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}
