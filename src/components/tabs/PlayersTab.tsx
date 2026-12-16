import React, { useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  Search,
  Star,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { usePelada } from '../../context/PeladaContext';
import {
  formatCurrency,
  getAvulsoPlans,
  type AdmStatus,
  type GenderType,
  type Player,
} from '../../types/pelada';
import { BottomSheet } from '../ui/Primitives';

type SortOption = 'type' | 'name' | 'rating' | 'present';

export const PlayersTab: React.FC = () => {
  const {
    currentPelada,
    peladaPlayers,
    isAdmin,
    isVolley,
    showRatings,
    setShowRatings,
    savePlayer,
    batchUpdatePlayers,
    deletePlayer,
    notify,
    askConfirm,
  } = usePelada();

  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('type');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [name, setName] = useState('');
  const [type, setType] = useState('mensalista');
  const [rating, setRating] = useState(3);
  const [gender, setGender] = useState<GenderType>('M');
  const [isSpecial, setIsSpecial] = useState(false);
  const [admStatus, setAdmStatus] = useState<AdmStatus>('normal');
  const [manualDebtDesc, setManualDebtDesc] = useState('');
  const [manualDebtAmount, setManualDebtAmount] = useState('');

  if (!currentPelada) return null;

  const avulsoPlans = useMemo(() => getAvulsoPlans(currentPelada), [currentPelada]);
  const accentBtn = isVolley
    ? 'bg-blue-700 hover:bg-blue-800 text-white'
    : 'bg-emerald-700 hover:bg-emerald-800 text-white';
  const accentText = isVolley ? 'text-blue-700' : 'text-emerald-700';
  const accentBgSoft = isVolley ? 'bg-blue-50 text-blue-700' : 'bg-emerald-50 text-emerald-700';
  const specialLabel = isVolley ? 'Líbero' : 'Goleiro';
  const specialEmoji = isVolley ? '' : '🧤';

  const confirmedCount = useMemo(
    () => peladaPlayers.filter((p) => p.playingToday).length,
    [peladaPlayers]
  );
  const mensalistasCount = useMemo(
    () => peladaPlayers.filter((p) => p.type === 'mensalista').length,
    [peladaPlayers]
  );
  const isAllSelected = peladaPlayers.length > 0 && confirmedCount === peladaPlayers.length;

  const filteredPlayers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = q
      ? peladaPlayers.filter((p) => p.name.toLowerCase().includes(q))
      : [...peladaPlayers];

    list.sort((a, b) => {
      if (sortBy === 'present') {
        if (Boolean(a.playingToday) !== Boolean(b.playingToday)) {
          return a.playingToday ? -1 : 1;
        }
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'rating') {
        if ((b.rating || 0) !== (a.rating || 0)) return (b.rating || 0) - (a.rating || 0);
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'type') {
        const aM = a.type === 'mensalista' ? 0 : 1;
        const bM = b.type === 'mensalista' ? 0 : 1;
        if (aM !== bM) return aM - bM;
        return a.name.localeCompare(b.name);
      }
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [peladaPlayers, searchTerm, sortBy]);

  const openCreateForm = () => {
    setEditingId(null);
    setName('');
    setType('mensalista');
    setRating(3);
    setGender('M');
    setIsSpecial(false);
    setAdmStatus('normal');
    setManualDebtDesc('');
    setManualDebtAmount('');
    setIsFormOpen(true);
  };

  const openEditForm = (player: Player) => {
    setEditingId(player.id);
    setName(player.name);
    setType(player.type || 'mensalista');
    setRating(Number(player.rating || 3));
    setGender(player.gender || 'M');
    setIsSpecial(Boolean(player.isSpecial));
    setAdmStatus(player.admStatus || 'normal');
    setManualDebtDesc('');
    setManualDebtAmount('');
    setIsFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const existing = editingId ? peladaPlayers.find((p) => p.id === editingId) : null;
    let debt = Number(existing?.debt || 0);
    const debtDetails = [...(existing?.debtDetails || [])];

    const extraVal = Number(manualDebtAmount || 0);
    if (extraVal > 0) {
      const desc = manualDebtDesc.trim() || 'Cobrança avulsa';
      debt += extraVal;
      debtDetails.push(`${desc} (R$ ${extraVal.toFixed(2)})`);
    }

    const payload: Player = {
      id: existing ? existing.id : Date.now(),
      peladaId: currentPelada.id,
      name: name.trim(),
      type,
      rating,
      gender,
      isSpecial,
      admStatus,
      playingToday: existing ? existing.playingToday : true,
      hasPlayedThisMonth: existing ? existing.hasPlayedThisMonth : false,
      debt,
      debtDetails,
      paid: debt === 0,
      wins: existing ? existing.wins : 0,
      matches: existing ? existing.matches : 0,
    };

    await savePlayer(payload);
    setIsFormOpen(false);
    notify(existing ? `${payload.name} atualizado!` : `${payload.name} adicionado ao elenco!`);
  };

  const togglePresence = async (player: Player) => {
    await savePlayer({ ...player, playingToday: !player.playingToday });
  };

  const handleSelectAll = async () => {
    const nextVal = !isAllSelected;
    await batchUpdatePlayers(peladaPlayers.map((p) => ({ ...p, playingToday: nextVal })));
    notify(nextVal ? 'Todos marcados para hoje.' : 'Lista de presença limpa.');
  };

  const handleSelectMensalistas = async () => {
    await batchUpdatePlayers(
      peladaPlayers.map((p) => ({ ...p, playingToday: p.type === 'mensalista' }))
    );
    notify('Apenas mensalistas marcados para hoje.');
  };

  const getTypeLabel = (t: string) => {
    if (t === 'mensalista') return 'Mensalista';
    return avulsoPlans.find((pl) => pl.id === t)?.name || 'Avulso';
  };

  return (
    <div className="space-y-6">
      {/* Top KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <p className="text-xs font-medium text-slate-500">Confirmados hoje</p>
          <p className={`font-mono tabular-nums text-2xl font-bold mt-1 ${accentText}`}>
            {confirmedCount}
            <span className="text-sm font-medium text-slate-400">
              /{currentPelada.maxPlayers || 18}
            </span>
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <p className="text-xs font-medium text-slate-500">Elenco total</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-1">
            {peladaPlayers.length}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <p className="text-xs font-medium text-slate-500">Mensalistas</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-1">
            {mensalistasCount}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <p className="text-xs font-medium text-slate-500">Avulsos</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-1">
            {peladaPlayers.length - mensalistasCount}
          </p>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            size={18}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            placeholder="Buscar jogador por nome..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 bg-slate-200/70 rounded-xl overflow-x-auto no-scrollbar">
            {(
              [
                ['type', 'Plano'],
                ['present', 'Presentes'],
                ['name', 'A-Z'],
                ['rating', 'Nota'],
              ] as Array<[SortOption, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSortBy(key)}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  sortBy === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowRatings(!showRatings)}
            className="min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {showRatings ? <EyeOff size={15} /> : <Eye size={15} />}
            <span>{showRatings ? 'Ocultar notas' : 'Mostrar notas'}</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={openCreateForm}
              className={`min-h-[44px] px-4 rounded-xl font-semibold text-sm inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${accentBtn}`}
            >
              <Plus size={18} />
              <span>Novo Jogador</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Presence Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-slate-500">
          Toque no jogador para confirmar ou remover da lista de hoje.
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSelectMensalistas}
            className="min-h-[40px] px-3 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <UserCheck size={14} />
            <span>Só mensalistas</span>
          </button>
          <button
            type="button"
            onClick={handleSelectAll}
            className="min-h-[40px] px-3 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Users size={14} />
            <span>{isAllSelected ? 'Limpar todos' : 'Marcar todos'}</span>
          </button>
        </div>
      </div>

      {/* Roster List */}
      <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
        {filteredPlayers.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Nenhum jogador encontrado.
          </div>
        ) : (
          filteredPlayers.map((player) => {
            const isPresent = Boolean(player.playingToday);
            const hasDebt = Number(player.debt || 0) > 0;
            const metaParts = [
              getTypeLabel(player.type),
              player.gender === 'F' ? 'Fem' : 'Masc',
              player.isSpecial ? specialLabel : null,
              player.admStatus === 'adm-isento' ? 'Isento' : null,
            ].filter(Boolean);

            return (
              <div
                key={player.id}
                className="flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-4 py-3 hover:bg-slate-50/70 transition-colors overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => togglePresence(player)}
                  className="flex-1 min-w-0 flex items-center gap-3 text-left min-h-[48px] focus-visible:outline-none overflow-hidden"
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
                      isPresent
                        ? isVolley
                          ? 'bg-blue-700 border-blue-700 text-white'
                          : 'bg-emerald-700 border-emerald-700 text-white'
                        : 'bg-slate-50 border-slate-200 text-transparent'
                    }`}
                  >
                    <Check size={18} strokeWidth={2.5} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`font-semibold text-sm sm:text-base truncate ${
                          isPresent ? 'text-slate-900' : 'text-slate-500'
                        }`}
                      >
                        {player.name}
                      </span>
                      {player.isSpecial && specialEmoji && (
                        <span
                          role="img"
                          aria-label={specialLabel}
                          title={specialLabel}
                          className="text-sm leading-none shrink-0"
                        >
                          {specialEmoji}
                        </span>
                      )}
                      {showRatings && currentPelada.drawMode !== 'random' && (
                        <span className="font-mono tabular-nums text-xs font-semibold text-amber-600 inline-flex items-center gap-0.5 shrink-0">
                          <Star size={12} className="fill-amber-500 text-amber-500" />
                          {player.rating || 3}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 leading-snug break-words">
                      {metaParts.join(' · ')}
                    </p>
                    {hasDebt && (
                      <p className="text-xs text-red-600 font-mono tabular-nums font-semibold mt-0.5 leading-snug">
                        Deve {formatCurrency(player.debt || 0)}
                      </p>
                    )}
                  </div>
                </button>

                {isAdmin && (
                  <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditForm(player)}
                      aria-label={`Editar ${player.name}`}
                      className="min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors"
                    >
                      <Edit3 size={17} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        askConfirm({
                          title: 'Remover jogador?',
                          message: `Deseja remover "${player.name}" do elenco deste grupo?`,
                          confirmLabel: 'Remover',
                          danger: true,
                          onConfirm: async () => {
                            await deletePlayer(player.id);
                            notify(`${player.name} removido.`, 'info');
                          },
                        })
                      }
                      aria-label={`Remover ${player.name}`}
                      className="min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Player BottomSheet */}
      <BottomSheet
        open={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingId ? 'Editar Jogador' : 'Novo Jogador'}
        subtitle={currentPelada.name}
        footer={
          <button
            type="submit"
            form="player-form"
            className={`w-full min-h-[48px] rounded-xl font-semibold text-sm transition-colors ${accentBtn}`}
          >
            {editingId ? 'Salvar Alterações' : 'Adicionar ao Elenco'}
          </button>
        }
      >
        <form id="player-form" onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nome do jogador
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Rafael Costa"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Plano
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full min-h-[46px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
              >
                <option value="mensalista">Mensalista</option>
                {avulsoPlans.map((pl) => (
                  <option key={pl.id} value={pl.id}>
                    {pl.name} ({formatCurrency(pl.fee)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Gênero (equilíbrio)
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(['M', 'F'] as GenderType[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGender(g)}
                    className={`min-h-[46px] rounded-xl border text-sm font-semibold transition-colors ${
                      gender === g
                        ? `${accentBgSoft} border-current`
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    {g === 'M' ? 'Masc' : 'Fem'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nível técnico (1 a 5 estrelas)
            </label>
            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className={`min-h-[46px] rounded-xl border font-mono text-sm font-bold flex items-center justify-center gap-1 transition-colors ${
                    rating === n
                      ? 'bg-amber-50 border-amber-500 text-amber-700'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  <Star
                    size={14}
                    className={rating === n ? 'fill-amber-500 text-amber-500' : 'text-slate-400'}
                  />
                  <span>{n}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setIsSpecial((v) => !v)}
              className={`min-h-[46px] px-3 rounded-xl border text-sm font-semibold text-left flex items-center justify-between transition-colors ${
                isSpecial
                  ? `${accentBgSoft} border-current`
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                {specialEmoji && (
                  <span aria-hidden="true" className="text-base leading-none">
                    {specialEmoji}
                  </span>
                )}
                <span>{specialLabel}</span>
              </span>
              <Check size={16} className={isSpecial ? 'opacity-100' : 'opacity-20'} />
            </button>

            <button
              type="button"
              onClick={() =>
                setAdmStatus((s) => (s === 'adm-isento' ? 'normal' : 'adm-isento'))
              }
              className={`min-h-[46px] px-3 rounded-xl border text-sm font-semibold text-left flex items-center justify-between transition-colors ${
                admStatus === 'adm-isento'
                  ? 'bg-amber-50 border-amber-400 text-amber-800'
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              <span>Isento taxa</span>
              <Check size={16} className={admStatus === 'adm-isento' ? 'opacity-100' : 'opacity-20'} />
            </button>
          </div>

          {editingId && (
            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              <p className="text-xs font-semibold text-slate-700">
                Lançar cobrança extra / multa (opcional)
              </p>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  placeholder="Descrição (ex: Multa)"
                  value={manualDebtDesc}
                  onChange={(e) => setManualDebtDesc(e.target.value)}
                  className="col-span-2 min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="R$"
                  value={manualDebtAmount}
                  onChange={(e) => setManualDebtAmount(e.target.value)}
                  className="min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono tabular-nums text-slate-900"
                />
              </div>
            </div>
          )}
        </form>
      </BottomSheet>
    </div>
  );
};
