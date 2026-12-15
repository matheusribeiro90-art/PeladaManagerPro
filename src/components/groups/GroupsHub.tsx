import React, { useState } from 'react';
import {
  ChevronRight,
  KeyRound,
  LogOut,
  MapPin,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { usePelada } from '../../context/PeladaContext';
import { DAYS_OF_WEEK, formatCurrency, type SportType } from '../../types/pelada';
import {
  BottomSheet,
  PWAInstallButton,
  SoccerBallIcon,
  VolleyballIcon,
} from '../ui/Primitives';

interface GroupsHubProps {
  onOpenPrivacy?: () => void;
}

export const GroupsHub: React.FC<GroupsHubProps> = ({ onOpenPrivacy }) => {
  const {
    user,
    isDemoMode,
    peladas,
    allPlayers,
    setSelectedPeladaId,
    createPelada,
    joinPeladaByCode,
    deletePelada,
    logout,
    askConfirm,
  } = usePelada();

  const [isNewOpen, setIsNewOpen] = useState(false);
  const [isJoinOpen, setIsJoinOpen] = useState(false);
  const [joinCode, setJoinCode] = useState('');

  const [name, setName] = useState('');
  const [sport, setSport] = useState<SportType>('volei');
  const [gameDay, setGameDay] = useState(3);
  const [startTime, setStartTime] = useState('20:00');
  const [endTime, setEndTime] = useState('22:00');
  const [location, setLocation] = useState('');
  const [court, setCourt] = useState('');
  const [maxPlayers, setMaxPlayers] = useState(18);
  const [monthlyFee, setMonthlyFee] = useState('90');
  const [avulsoFee, setAvulsoFee] = useState('25');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [creating, setCreating] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      await createPelada({
        name,
        sport,
        gameDay,
        startTime,
        endTime,
        location,
        court,
        maxPlayers,
        monthlyFee: Number(monthlyFee || 0),
        avulsoPlans: [{ id: 'avulso', name: 'Avulso', fee: Number(avulsoFee || 0) }],
        paymentMethod,
      });
      setIsNewOpen(false);
      setName('');
      setLocation('');
      setCourt('');
    } finally {
      setCreating(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await joinPeladaByCode(joinCode);
    if (ok) {
      setJoinCode('');
      setIsJoinOpen(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/assets/aistudio/Gemini_Generated_Image_276e158d45ce44c4_55e51609.jpeg"
              alt="Pelada Manager"
              className="w-9 h-9 rounded-xl object-cover border border-slate-200/80 shadow-xs shrink-0"
            />
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 truncate">
              Pelada Manager
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={logout}
              aria-label="Sair"
              className="min-h-[44px] min-w-[44px] px-3 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 inline-flex items-center justify-center gap-2 text-sm font-medium transition-colors"
            >
              <LogOut size={18} />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-10 space-y-8">
        {/* Heading + Quick Actions */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-slate-500">
              {isDemoMode ? 'Modo Demonstração (dados locais de teste)' : user?.email}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
              Meus Grupos
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsJoinOpen(true)}
              className="min-h-[46px] px-4 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 font-semibold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <KeyRound size={16} />
              <span>Entrar com código</span>
            </button>
            <button
              type="button"
              onClick={() => setIsNewOpen(true)}
              className="min-h-[46px] px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-semibold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Plus size={18} />
              <span>Novo Grupo</span>
            </button>
          </div>
        </div>

        {/* Groups Grid */}
        {peladas.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center max-w-lg mx-auto">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center mx-auto mb-4">
              <VolleyballIcon size={28} />
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Nenhum grupo encontrado
            </h2>
            <p className="text-sm text-slate-500 mt-2 leading-relaxed">
              Crie seu primeiro grupo de vôlei ou futebol, ou peça o código de convite ao organizador da sua pelada.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center mt-6">
              <button
                type="button"
                onClick={() => setIsNewOpen(true)}
                className="min-h-[46px] px-5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-semibold text-sm"
              >
                Criar Primeiro Grupo
              </button>
              <button
                type="button"
                onClick={() => setIsJoinOpen(true)}
                className="min-h-[46px] px-5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm"
              >
                Usar Código de Convite
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {peladas.map((p) => {
              const isV = p.sport === 'volei';
              const groupPlayers = allPlayers.filter((pl) => Number(pl.peladaId) === Number(p.id));
              const confirmedCount = groupPlayers.filter((pl) => pl.playingToday).length;
              const isGroupOwner = p.ownerId === user?.uid;

              return (
                <div
                  key={p.id}
                  className="group bg-white rounded-2xl border border-slate-200/80 hover:border-slate-300 transition-all flex flex-col justify-between overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedPeladaId(p.id)}
                    className="text-left p-5 flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-t-2xl"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                          isV
                            ? 'bg-blue-50 text-blue-700'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {isV ? <VolleyballIcon size={22} /> : <SoccerBallIcon size={22} />}
                      </div>
                      <ChevronRight
                        size={20}
                        className="text-slate-300 group-hover:text-slate-600 group-hover:translate-x-0.5 transition-all mt-1"
                      />
                    </div>

                    <h3 className="font-display text-lg font-bold text-slate-900 mt-4 leading-snug">
                      {p.name}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mt-1.5">
                      <span className={isV ? 'text-blue-700 font-semibold' : 'text-emerald-700 font-semibold'}>
                        {isV ? 'Vôlei' : 'Futebol'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{DAYS_OF_WEEK[p.gameDay ?? 3]}</span>
                      {p.startTime && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{p.startTime}</span>
                        </>
                      )}
                    </div>

                    {p.location && (
                      <p className="flex items-center gap-1.5 text-xs text-slate-500 mt-3 truncate">
                        <MapPin size={14} className="shrink-0 text-slate-400" />
                        <span className="truncate">
                          {p.location}
                          {p.court ? ` — Quadra ${p.court}` : ''}
                        </span>
                      </p>
                    )}

                    <div className="grid grid-cols-2 gap-3 mt-5 pt-4 border-t border-slate-100">
                      <div>
                        <p className="text-xs text-slate-500">Confirmados hoje</p>
                        <p className="font-mono tabular-nums text-base font-bold text-slate-900 mt-0.5 flex items-center gap-1.5">
                          <Users size={15} className="text-slate-400" />
                          <span>
                            {confirmedCount}/{groupPlayers.length}
                          </span>
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Mensalidade</p>
                        <p className="font-mono tabular-nums text-base font-bold text-slate-900 mt-0.5">
                          {formatCurrency(p.monthlyFee || 0)}
                        </p>
                      </div>
                    </div>
                  </button>

                  {isGroupOwner && (
                    <div className="px-5 py-2.5 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                      <span className="font-mono tabular-nums">
                        Código: <strong className="text-slate-700">{p.inviteCode}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          askConfirm({
                            title: 'Excluir grupo?',
                            message: `Tem certeza que deseja excluir "${p.name}" e todo o histórico? Esta ação não pode ser desfeita.`,
                            confirmLabel: 'Excluir',
                            danger: true,
                            onConfirm: () => deletePelada(p.id),
                          })
                        }
                        aria-label={`Excluir ${p.name}`}
                        className="min-h-[36px] px-2.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 inline-flex items-center gap-1 transition-colors"
                      >
                        <Trash2 size={14} />
                        <span>Excluir</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      {onOpenPrivacy && (
        <footer className="max-w-6xl w-full mx-auto px-4 sm:px-8 pb-8 pt-2 flex items-center justify-between text-xs text-slate-400">
          <span>Pelada Manager</span>
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="text-slate-500 hover:text-blue-700 font-medium underline underline-offset-2 transition-colors py-2"
          >
            Política de Privacidade
          </button>
        </footer>
      )}

      {/* New Group BottomSheet */}
      <BottomSheet
        open={isNewOpen}
        onClose={() => setIsNewOpen(false)}
        title="Novo Grupo"
        subtitle="Configure os dados básicos da sua pelada"
        footer={
          <button
            type="submit"
            form="new-pelada-form"
            disabled={creating}
            className="w-full min-h-[48px] rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-semibold text-sm transition-colors disabled:opacity-60"
          >
            {creating ? 'Criando...' : 'Criar Grupo'}
          </button>
        }
      >
        <form id="new-pelada-form" onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Esporte
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSport('volei')}
                className={`min-h-[48px] rounded-xl border font-semibold text-sm flex items-center justify-center gap-2 transition-colors ${
                  sport === 'volei'
                    ? 'border-blue-600 bg-blue-50 text-blue-800'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <VolleyballIcon size={18} />
                <span>Vôlei</span>
              </button>
              <button
                type="button"
                onClick={() => setSport('futebol')}
                className={`min-h-[48px] rounded-xl border font-semibold text-sm flex items-center justify-center gap-2 transition-colors ${
                  sport === 'futebol'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <SoccerBallIcon size={18} />
                <span>Futebol</span>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nome do grupo
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Vôlei de Quarta — Arena Central"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Dia da semana
              </label>
              <select
                value={gameDay}
                onChange={(e) => setGameDay(Number(e.target.value))}
                className="w-full min-h-[46px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600"
              >
                {DAYS_OF_WEEK.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Limite de vagas
              </label>
              <input
                type="number"
                min={4}
                max={60}
                value={maxPlayers}
                onChange={(e) => setMaxPlayers(Number(e.target.value))}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Início
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Término
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Local / Arena
              </label>
              <input
                type="text"
                placeholder="Ex: Arena Central"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Quadra
              </label>
              <input
                type="text"
                placeholder="02"
                value={court}
                onChange={(e) => setCourt(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Mensalidade (R$)
              </label>
              <input
                type="number"
                min={0}
                value={monthlyFee}
                onChange={(e) => setMonthlyFee(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono tabular-nums text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Avulso (R$)
              </label>
              <input
                type="number"
                min={0}
                value={avulsoFee}
                onChange={(e) => setAvulsoFee(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono tabular-nums text-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Chave Pix (opcional)
            </label>
            <input
              type="text"
              placeholder="E-mail, CPF ou celular para cobranças"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
            />
          </div>
        </form>
      </BottomSheet>

      {/* Join Group BottomSheet */}
      <BottomSheet
        open={isJoinOpen}
        onClose={() => setIsJoinOpen(false)}
        title="Entrar em um grupo"
        subtitle="Aceita código público (jogador) ou código de administrador"
        footer={
          <button
            type="submit"
            form="join-pelada-form"
            className="w-full min-h-[48px] rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-semibold text-sm"
          >
            Confirmar Código
          </button>
        }
      >
        <form id="join-pelada-form" onSubmit={handleJoin} className="space-y-3">
          <input
            type="text"
            required
            placeholder="EX: VOL482"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            className="w-full min-h-[52px] px-4 rounded-xl bg-slate-50 border border-slate-200 text-center font-mono text-lg font-bold tracking-[0.2em] text-slate-900 uppercase focus:outline-none focus:bg-white focus:border-blue-600"
          />
          <p className="text-xs text-slate-500 text-center">
            Peça o código ao organizador na tela de Definições do grupo.
          </p>
        </form>
      </BottomSheet>
    </div>
  );
};
