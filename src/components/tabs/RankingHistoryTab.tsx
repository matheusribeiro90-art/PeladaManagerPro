import React, { useMemo, useState } from 'react';
import { Calendar, Medal, Minus, Plus, Trash2, Trophy } from 'lucide-react';
import { usePelada } from '../../context/PeladaContext';

type SubMode = 'ranking' | 'historico';
type RankSort = 'wins' | 'winRate' | 'matches' | 'goals' | 'assists';

function getYearKey(dateStr?: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('/');
  if (parts.length === 3 && parts[2].trim().length === 4) return parts[2].trim();
  return '';
}

function getMonthKey(dateStr?: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('/');
  if (parts.length === 3) return `${parts[1].trim().padStart(2, '0')}/${parts[2].trim()}`;
  return '';
}

function formatMonth(mmYyyy: string, selectedYear: string): string {
  if (mmYyyy === 'year') return `Geral ${selectedYear}`;
  const [mm, yyyy] = mmYyyy.split('/');
  const names = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
  ];
  const idx = Number(mm) - 1;
  return idx >= 0 && idx < 12 ? `${names[idx]} ${yyyy}` : mmYyyy;
}

export const RankingHistoryTab: React.FC = () => {
  const { currentPelada, peladaPlayers, isAdmin, isVolley, updatePelada, notify, askConfirm } =
    usePelada();

  const currentYear = String(new Date().getFullYear());
  const [mode, setMode] = useState<SubMode>('ranking');
  const [selectedYear, setSelectedYear] = useState<string>(currentYear);
  const [monthFilter, setMonthFilter] = useState<string>('year');
  const [sortBy, setSortBy] = useState<RankSort>('wins');
  const [minMatches, setMinMatches] = useState(0);

  if (!currentPelada) return null;

  const history = currentPelada.history || [];
  const accentText = isVolley ? 'text-blue-700' : 'text-emerald-700';

  const availableYears = useMemo(() => {
    const set = new Set<string>([currentYear]);
    history.forEach((h) => {
      const y = getYearKey(h.date);
      if (y) set.add(y);
    });
    return Array.from(set).sort((a, b) => Number(b) - Number(a));
  }, [history, currentYear]);

  const yearHistory = useMemo(
    () => history.filter((h) => getYearKey(h.date) === selectedYear),
    [history, selectedYear]
  );

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    yearHistory.forEach((h) => {
      const m = getMonthKey(h.date);
      if (m) set.add(m);
    });
    return Array.from(set).sort((a, b) => {
      const [ma, ya] = a.split('/').map(Number);
      const [mb, yb] = b.split('/').map(Number);
      return yb !== ya ? yb - ya : mb - ma;
    });
  }, [yearHistory]);

  const playerNameById = useMemo(() => {
    const m = new Map<string, string>();
    peladaPlayers.forEach((p) => m.set(String(p.id), p.name));
    return m;
  }, [peladaPlayers]);

  // Strict per-year aggregation — never carries stats over from previous years
  const rankingRows = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        wins: number;
        matches: number;
        winRate: number;
        goals: number;
        assists: number;
      }
    >();

    const targetSessions =
      monthFilter === 'year'
        ? yearHistory
        : yearHistory.filter((h) => getMonthKey(h.date) === monthFilter);

    targetSessions.forEach((session) => {
      Object.entries(session.playerStats || {}).forEach(([pid, st]) => {
        const displayName = playerNameById.get(pid) || st.name;
        const prev = map.get(pid) || {
          id: pid,
          name: displayName,
          wins: 0,
          matches: 0,
          winRate: 0,
          goals: 0,
          assists: 0,
        };
        prev.name = displayName;
        prev.wins += Number(st.wins || 0);
        prev.matches += Number(st.matches || 0);
        prev.goals += Number(st.goals || 0);
        prev.assists += Number(st.assists || 0);
        prev.winRate = prev.matches > 0 ? Math.round((prev.wins / prev.matches) * 100) : 0;
        map.set(pid, prev);
      });
    });

    const effectiveSort: RankSort =
      isVolley && (sortBy === 'goals' || sortBy === 'assists') ? 'wins' : sortBy;

    return Array.from(map.values())
      .filter((r) => r.matches >= minMatches)
      .sort((a, b) => {
        if (effectiveSort === 'goals') {
          if (b.goals !== a.goals) return b.goals - a.goals;
          if (b.assists !== a.assists) return b.assists - a.assists;
          return b.wins - a.wins;
        }
        if (effectiveSort === 'assists') {
          if (b.assists !== a.assists) return b.assists - a.assists;
          if (b.goals !== a.goals) return b.goals - a.goals;
          return b.wins - a.wins;
        }
        if (effectiveSort === 'winRate') {
          if (b.winRate !== a.winRate) return b.winRate - a.winRate;
          return b.wins - a.wins;
        }
        if (effectiveSort === 'matches') {
          if (b.matches !== a.matches) return b.matches - a.matches;
          return b.wins - a.wins;
        }
        if (b.wins !== a.wins) return b.wins - a.wins;
        return b.winRate - a.winRate;
      });
  }, [monthFilter, yearHistory, playerNameById, minMatches, sortBy, isVolley]);

  const handleYearChange = (nextYear: string) => {
    setSelectedYear(nextYear);
    setMonthFilter('year');
  };

  const handleDeleteHistory = (sessionId: number, dateStr: string) => {
    askConfirm({
      title: 'Apagar registro de pelada?',
      message: `Remover a sessão do dia ${dateStr} do histórico?`,
      confirmLabel: 'Apagar',
      danger: true,
      onConfirm: async () => {
        await updatePelada(currentPelada.id, {
          history: history.filter((h) => h.id !== sessionId),
        });
        notify('Registro removido do histórico.', 'info');
      },
    });
  };

  const podium = rankingRows.slice(0, 3);
  const activeSort: RankSort =
    isVolley && (sortBy === 'goals' || sortBy === 'assists') ? 'wins' : sortBy;

  return (
    <div className="space-y-6">
      {/* Mode Switcher & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="grid grid-cols-2 p-1 bg-slate-200/70 rounded-xl w-full sm:w-64 shrink-0">
            <button
              type="button"
              onClick={() => setMode('ranking')}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                mode === 'ranking'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Ranking
            </button>
            <button
              type="button"
              onClick={() => setMode('historico')}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                mode === 'historico'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Histórico ({yearHistory.length})
            </button>
          </div>

          <select
            value={selectedYear}
            onChange={(e) => handleYearChange(e.target.value)}
            aria-label="Selecionar ano da temporada"
            className="min-h-[44px] px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 font-mono tabular-nums"
          >
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>
                Temporada {yr}
              </option>
            ))}
          </select>
        </div>

        {mode === 'ranking' && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              aria-label="Filtrar período do ranking"
              className="min-h-[44px] px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800"
            >
              <option value="year">Geral {selectedYear}</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonth(m, selectedYear)}
                </option>
              ))}
            </select>

            <select
              value={activeSort}
              onChange={(e) => setSortBy(e.target.value as RankSort)}
              aria-label="Ordenar ranking"
              className="min-h-[44px] px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800"
            >
              <option value="wins">Ordenar: Vitórias</option>
              <option value="winRate">Ordenar: Aproveitamento</option>
              <option value="matches">Ordenar: Jogos</option>
              {!isVolley && <option value="goals">Ordenar: ⚽ Artilharia (Gols)</option>}
              {!isVolley && <option value="assists">Ordenar: 👟 Assistências</option>}
            </select>

            {/* Tactile Minimum Games Stepper (- / N / +) */}
            <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl pl-3 pr-1 min-h-[44px]">
              <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">
                Mín. jogos:
              </span>
              <div className="flex items-center">
                <button
                  type="button"
                  onClick={() => setMinMatches((n) => Math.max(0, n - 1))}
                  disabled={minMatches === 0}
                  aria-label="Diminuir mínimo de jogos"
                  className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-30 transition-colors"
                >
                  <Minus size={15} />
                </button>
                <span className="w-8 text-center font-mono tabular-nums text-sm font-bold text-slate-900">
                  {minMatches}
                </span>
                <button
                  type="button"
                  onClick={() => setMinMatches((n) => n + 1)}
                  aria-label="Aumentar mínimo de jogos"
                  className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  <Plus size={15} />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {mode === 'ranking' ? (
        rankingRows.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center">
            <Trophy size={30} className="text-slate-300 mx-auto mb-2" />
            <p className="font-semibold text-slate-900">
              Ainda sem estatísticas em {selectedYear}
            </p>
            <p className="text-sm text-slate-500 mt-1">
              O ranking conta apenas as peladas de {selectedYear} (sem misturar anos anteriores). Encerre uma pelada na aba Times para começar.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Top 3 Podium Cards */}
            {podium.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
                {podium.map((player, index) => {
                  const medalColors = [
                    'text-amber-500',
                    'text-slate-400',
                    'text-amber-700',
                  ];
                  const primaryStat =
                    !isVolley && activeSort === 'goals'
                      ? `${player.goals}⚽`
                      : !isVolley && activeSort === 'assists'
                      ? `${player.assists}👟`
                      : `${player.wins}V`;

                  return (
                    <div
                      key={player.id}
                      className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center shrink-0">
                          <Medal size={20} className={medalColors[index]} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs text-slate-500 font-semibold">
                            {index + 1}º lugar
                          </p>
                          <p className="font-display text-base font-bold text-slate-900 truncate">
                            {player.name}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className={`font-mono tabular-nums text-lg font-bold ${accentText}`}>
                          {primaryStat}
                        </p>
                        <p className="font-mono tabular-nums text-xs text-slate-500">
                          {isVolley
                            ? `${player.winRate}% · ${player.matches}J`
                            : `${player.wins}V · ${player.goals}⚽ · ${player.assists}👟`}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Full Table */}
            <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
              {isVolley ? (
                <>
                  <div className="grid grid-cols-12 px-4 py-3 bg-slate-50 border-b border-slate-100 text-xs font-semibold text-slate-500">
                    <span className="col-span-1">#</span>
                    <span className="col-span-5">Jogador</span>
                    <span className="col-span-2 text-right">Vitórias</span>
                    <span className="col-span-2 text-right">Jogos</span>
                    <span className="col-span-2 text-right">Aprov.</span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {rankingRows.map((row, idx) => (
                      <div
                        key={row.id}
                        className="grid grid-cols-12 items-center px-4 py-3 text-sm"
                      >
                        <span className="col-span-1 font-mono tabular-nums text-xs font-bold text-slate-400">
                          {idx + 1}
                        </span>
                        <span className="col-span-5 font-semibold text-slate-900 truncate pr-2">
                          {row.name}
                        </span>
                        <span className={`col-span-2 text-right font-mono tabular-nums font-bold ${accentText}`}>
                          {row.wins}
                        </span>
                        <span className="col-span-2 text-right font-mono tabular-nums text-slate-600">
                          {row.matches}
                        </span>
                        <span className="col-span-2 text-right font-mono tabular-nums font-semibold text-slate-800">
                          {row.winRate}%
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-12 px-3 sm:px-4 py-3 bg-slate-50 border-b border-slate-100 text-[11px] sm:text-xs font-semibold text-slate-500">
                    <span className="col-span-1">#</span>
                    <span className="col-span-4">Jogador</span>
                    <span className="col-span-2 text-right">⚽</span>
                    <span className="col-span-2 text-right">👟</span>
                    <span className="col-span-1 text-right">V</span>
                    <span className="col-span-2 text-right">Aprov.</span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {rankingRows.map((row, idx) => (
                      <div
                        key={row.id}
                        className="grid grid-cols-12 items-center px-3 sm:px-4 py-3 text-xs sm:text-sm"
                      >
                        <span className="col-span-1 font-mono tabular-nums text-xs font-bold text-slate-400">
                          {idx + 1}
                        </span>
                        <span className="col-span-4 font-semibold text-slate-900 truncate pr-1.5">
                          {row.name}
                        </span>
                        <span className="col-span-2 text-right font-mono tabular-nums font-bold text-slate-900">
                          {row.goals}
                        </span>
                        <span className="col-span-2 text-right font-mono tabular-nums font-semibold text-blue-700">
                          {row.assists}
                        </span>
                        <span className={`col-span-1 text-right font-mono tabular-nums font-bold ${accentText}`}>
                          {row.wins}
                        </span>
                        <span className="col-span-2 text-right font-mono tabular-nums text-slate-600">
                          {row.winRate}%
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )
      ) : yearHistory.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center">
          <Calendar size={30} className="text-slate-300 mx-auto mb-2" />
          <p className="font-semibold text-slate-900">
            Nenhuma pelada registrada em {selectedYear}
          </p>
          <p className="text-sm text-slate-500 mt-1">
            Ao encerrar uma sessão na aba Times, ela aparece automaticamente aqui.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {yearHistory.map((session) => {
            const playersArr = Object.values(session.playerStats || {}).sort(
              (a, b) => b.wins - a.wins
            );
            return (
              <div
                key={session.id}
                className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden"
              >
                <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-display text-base font-bold text-slate-900 font-mono tabular-nums">
                      {session.date}
                    </p>
                    <p className="text-xs text-slate-500">
                      {playersArr.length} presentes · Sorteio{' '}
                      {session.mode === 'random' ? 'Aleatório' : 'Equilibrado'}
                    </p>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDeleteHistory(session.id, session.date)}
                      aria-label="Apagar histórico"
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>

                <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-xs">
                  {playersArr.map((st, i) => (
                    <div
                      key={`${st.name}_${i}`}
                      className="flex items-center justify-between gap-2 py-1 border-b border-slate-50"
                    >
                      <span className="text-slate-800 font-medium truncate">{st.name}</span>
                      <span className="font-mono tabular-nums text-slate-500 shrink-0 inline-flex items-center gap-1.5">
                        {!isVolley && Number(st.goals || 0) > 0 && (
                          <span className="text-slate-800 font-semibold">{st.goals}⚽</span>
                        )}
                        {!isVolley && Number(st.assists || 0) > 0 && (
                          <span className="text-blue-700 font-semibold">{st.assists}👟</span>
                        )}
                        <span>
                          <strong className="text-slate-900">{st.wins}V</strong>/{st.matches}J
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
