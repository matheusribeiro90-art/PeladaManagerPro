import React from 'react';
import { CalendarSync, Copy, Trash2 } from 'lucide-react';
import { usePelada } from '../../context/PeladaContext';
import { DAYS_OF_WEEK, type DrawMode, type SportType } from '../../types/pelada';
import { BottomSheet } from '../ui/Primitives';

interface Props {
  open: boolean;
  onClose: () => void;
}

export const GroupSettingsSheet: React.FC<Props> = ({ open, onClose }) => {
  const {
    currentPelada,
    peladaPlayers,
    isAdmin,
    isOwner,
    isVolley,
    updatePelada,
    batchUpdatePlayers,
    deletePelada,
    notify,
    askConfirm,
  } = usePelada();

  if (!currentPelada) return null;

  const copyCode = async (code: string, label: string) => {
    await navigator.clipboard.writeText(code);
    notify(`${label} copiado!`);
  };

  const handleMonthFlip = () => {
    askConfirm({
      title: 'Virar o mês dos mensalistas?',
      message:
        'Isso marca todos os mensalistas como ainda não cobrados no novo mês, preparando a próxima mensalidade ao encerrar a primeira pelada.',
      confirmLabel: 'Confirmar Virada',
      onConfirm: async () => {
        await batchUpdatePlayers(
          peladaPlayers.map((p) => ({ ...p, hasPlayedThisMonth: false }))
        );
        notify('Mês virado! Mensalidades prontas para o novo ciclo.');
      },
    });
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Definições do Grupo"
      subtitle={currentPelada.name}
    >
      {/* Invite Codes */}
      <div className="space-y-3">
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-slate-500">Código Público (Jogadores)</p>
            <p className="font-mono text-lg font-bold tracking-[0.18em] text-slate-900 mt-0.5">
              {currentPelada.inviteCode}
            </p>
          </div>
          <button
            type="button"
            onClick={() => copyCode(currentPelada.inviteCode, 'Código público')}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 flex items-center justify-center"
          >
            <Copy size={17} />
          </button>
        </div>

        {isAdmin && (
          <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-amber-800">Código de Administrador</p>
              <p className="font-mono text-lg font-bold tracking-[0.18em] text-amber-950 mt-0.5">
                {currentPelada.adminCode}
              </p>
            </div>
            <button
              type="button"
              onClick={() => copyCode(currentPelada.adminCode, 'Código de administrador')}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-amber-200 text-amber-800 hover:bg-amber-100 flex items-center justify-center"
            >
              <Copy size={17} />
            </button>
          </div>
        )}
      </div>

      {isAdmin && (
        <div className="space-y-4 pt-3 border-t border-slate-100">
          {/* Sport & Draw Mode */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Modalidade
              </label>
              <select
                value={currentPelada.sport}
                onChange={(e) =>
                  updatePelada(currentPelada.id, { sport: e.target.value as SportType })
                }
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-medium text-slate-900"
              >
                <option value="volei">Vôlei</option>
                <option value="futebol">Futebol</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Modo de sorteio
              </label>
              <select
                value={currentPelada.drawMode || 'balanced'}
                onChange={(e) =>
                  updatePelada(currentPelada.id, { drawMode: e.target.value as DrawMode })
                }
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-medium text-slate-900"
              >
                <option value="balanced">Equilibrado (Notas)</option>
                <option value="random">Aleatório</option>
              </select>
            </div>
          </div>

          {/* Schedule & Capacity */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Dia da pelada
              </label>
              <select
                value={currentPelada.gameDay ?? 3}
                onChange={(e) =>
                  updatePelada(currentPelada.id, { gameDay: Number(e.target.value) })
                }
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
              >
                {DAYS_OF_WEEK.map((d, idx) => (
                  <option key={d} value={idx}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Vagas na lista
              </label>
              <input
                type="number"
                min={4}
                max={60}
                value={currentPelada.maxPlayers ?? 18}
                onChange={(e) =>
                  updatePelada(currentPelada.id, { maxPlayers: Number(e.target.value) })
                }
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 font-mono text-sm text-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Início</label>
              <input
                type="time"
                value={currentPelada.startTime || ''}
                onChange={(e) => updatePelada(currentPelada.id, { startTime: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Término</label>
              <input
                type="time"
                value={currentPelada.endTime || ''}
                onChange={(e) => updatePelada(currentPelada.id, { endTime: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 font-mono text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Local</label>
              <input
                type="text"
                value={currentPelada.location || ''}
                onChange={(e) => updatePelada(currentPelada.id, { location: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Quadra</label>
              <input
                type="text"
                value={currentPelada.court || ''}
                onChange={(e) => updatePelada(currentPelada.id, { court: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
              />
            </div>
          </div>

          {/* Dropout Penalty */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3">
            <label className="flex items-center justify-between cursor-pointer text-xs font-semibold text-slate-800">
              <span>Multa por desistência em cima da hora</span>
              <input
                type="checkbox"
                checked={Boolean(currentPelada.dropoutPenaltyActive)}
                onChange={(e) =>
                  updatePelada(currentPelada.id, { dropoutPenaltyActive: e.target.checked })
                }
                className="w-4 h-4 accent-blue-700"
              />
            </label>
            {currentPelada.dropoutPenaltyActive && (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                    Horas antes
                  </label>
                  <input
                    type="number"
                    min={0}
                    placeholder="Ex: 12"
                    value={currentPelada.dropoutPenaltyHours ?? ''}
                    onChange={(e) =>
                      updatePelada(currentPelada.id, {
                        dropoutPenaltyHours: e.target.value === '' ? 0 : Number(e.target.value),
                      })
                    }
                    className="w-full min-h-[42px] px-3 rounded-lg bg-white border border-slate-200 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                    Valor da multa (R$)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    placeholder="Ex: 25"
                    value={currentPelada.dropoutPenaltyFee ?? ''}
                    onChange={(e) =>
                      updatePelada(currentPelada.id, {
                        dropoutPenaltyFee: e.target.value === '' ? 0 : Number(e.target.value),
                      })
                    }
                    className="w-full min-h-[42px] px-3 rounded-lg bg-white border border-slate-200 font-mono text-xs"
                  />
                </div>
              </div>
            )}

            {!isVolley && (
              <div className="pt-2 border-t border-slate-200/70 space-y-2.5">
                <label className="flex items-center justify-between cursor-pointer text-xs font-semibold text-slate-800">
                  <span>🧤 Multa específica para Goleiros</span>
                  <input
                    type="checkbox"
                    checked={Boolean(currentPelada.gkPenaltyActive)}
                    onChange={(e) =>
                      updatePelada(currentPelada.id, { gkPenaltyActive: e.target.checked })
                    }
                    className="w-4 h-4 accent-emerald-700"
                  />
                </label>

                {currentPelada.gkPenaltyActive && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                        Horas antes (Goleiro)
                      </label>
                      <input
                        type="number"
                        min={0}
                        placeholder="Ex: 12"
                        value={currentPelada.gkPenaltyHours ?? ''}
                        onChange={(e) =>
                          updatePelada(currentPelada.id, {
                            gkPenaltyHours: e.target.value === '' ? 0 : Number(e.target.value),
                          })
                        }
                        className="w-full min-h-[42px] px-3 rounded-lg bg-white border border-slate-200 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                        Multa Goleiro (R$)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        placeholder="Ex: 30"
                        value={currentPelada.gkPenaltyFee ?? ''}
                        onChange={(e) =>
                          updatePelada(currentPelada.id, {
                            gkPenaltyFee: e.target.value === '' ? 0 : Number(e.target.value),
                          })
                        }
                        className="w-full min-h-[42px] px-3 rounded-lg bg-white border border-slate-200 font-mono text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* MVP Voting Toggle (Melhor em Quadra / Campo) */}
          <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80 space-y-3">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <span className="text-xs font-bold text-slate-900 block">
                  🏆 Votação: {isVolley ? 'Melhor em Quadra' : 'Melhor em Campo'}
                </span>
                <span className="text-[11px] text-slate-600 block mt-0.5 leading-snug">
                  Ativa a aba Craque no menu e gera link de votação Top 3 ao encerrar a pelada
                </span>
              </div>
              <input
                type="checkbox"
                checked={Boolean(currentPelada.mvpVotingEnabled)}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  updatePelada(currentPelada.id, {
                    mvpVotingEnabled: enabled,
                    mvpPointsConfig: currentPelada.mvpPointsConfig || {
                      first: 20,
                      second: 18,
                      third: 15,
                    },
                  });
                  notify(
                    enabled
                      ? `Aba Craque (${isVolley ? 'Melhor em Quadra' : 'Melhor em Campo'}) ativada!`
                      : 'Votação de Craque desativada.',
                    'info'
                  );
                }}
                className="w-4 h-4 accent-blue-700 shrink-0"
              />
            </label>

            {currentPelada.mvpVotingEnabled && (() => {
              const voteMode = currentPelada.mvpVoteMode || 'top3';
              const basePts = currentPelada.mvpPointsConfig || {
                first: 20,
                second: 18,
                third: 15,
              };
              return (
                <div className="space-y-3 pt-2 border-t border-amber-200/70">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wide mb-1.5">
                      Formato da votação
                    </label>
                    <div className="grid grid-cols-2 p-1 bg-white/80 border border-amber-200/80 rounded-xl gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          updatePelada(currentPelada.id, {
                            mvpVoteMode: 'single',
                          })
                        }
                        className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
                          voteMode === 'single'
                            ? 'bg-slate-900 text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Voto Único (1)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updatePelada(currentPelada.id, {
                            mvpVoteMode: 'top3',
                          })
                        }
                        className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
                          voteMode === 'top3'
                            ? 'bg-slate-900 text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Top 3 (1º, 2º, 3º)
                      </button>
                    </div>
                  </div>

                  {voteMode === 'single' ? (
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">
                        🏆 Pontos por voto recebido
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={basePts.first}
                        onChange={(e) =>
                          updatePelada(currentPelada.id, {
                            mvpPointsConfig: {
                              ...basePts,
                              first: Math.max(1, Number(e.target.value) || 1),
                            },
                          })
                        }
                        className="w-full min-h-[40px] px-3 rounded-lg bg-white border border-amber-200 font-mono text-xs font-bold text-slate-900"
                      />
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          ['first', '🥇 1º (pts)', 20],
                          ['second', '🥈 2º (pts)', 18],
                          ['third', '🥉 3º (pts)', 15],
                        ] as const
                      ).map(([field, label, fallback]) => (
                        <div key={field}>
                          <label className="block text-[10px] font-bold text-slate-600 mb-1">
                            {label}
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={currentPelada.mvpPointsConfig?.[field] ?? fallback}
                            onChange={(e) =>
                              updatePelada(currentPelada.id, {
                                mvpPointsConfig: {
                                  ...basePts,
                                  [field]: Math.max(1, Number(e.target.value) || 1),
                                },
                              })
                            }
                            className="w-full min-h-[40px] px-2.5 rounded-lg bg-white border border-amber-200 font-mono text-xs font-bold text-slate-900 text-center"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Auto-Close Schedule Selector (Manual vs 12h / 24h / 48h) */}
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wide mb-1.5">
                      Encerramento da votação
                    </label>
                    <div className="grid grid-cols-4 p-1 bg-white/80 border border-amber-200/80 rounded-xl gap-1">
                      {(
                        [
                          [0, 'Manual'],
                          [12, '12h'],
                          [24, '24h'],
                          [48, '48h'],
                        ] as const
                      ).map(([hrs, label]) => {
                        const active = Number(currentPelada.mvpAutoCloseHours || 0) === hrs;
                        return (
                          <button
                            key={hrs}
                            type="button"
                            onClick={() =>
                              updatePelada(currentPelada.id, {
                                mvpAutoCloseHours: hrs === 0 ? null : hrs,
                              })
                            }
                            className={`min-h-[36px] rounded-lg text-xs font-bold transition-colors ${
                              active
                                ? 'bg-slate-900 text-white shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1.5 leading-snug">
                      {Number(currentPelada.mvpAutoCloseHours || 0) > 0
                        ? `Fecha sozinha ${currentPelada.mvpAutoCloseHours}h após encerrar a pelada (você ainda pode encerrar antes se quiser).`
                        : 'Fica aberta até você clicar em "Encerrar e Revelar Pódio" na aba Craque.'}
                    </p>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Month Flip + Danger Zone */}
          <div className="pt-3 border-t border-slate-100 space-y-2.5">
            <button
              type="button"
              onClick={handleMonthFlip}
              className="w-full min-h-[46px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm flex items-center justify-center gap-2"
            >
              <CalendarSync size={17} />
              <span>Virar Mês (Resetar Mensalistas)</span>
            </button>

            {isOwner && (
              <button
                type="button"
                onClick={() =>
                  askConfirm({
                    title: 'Excluir grupo permanentemente?',
                    message: `Todos os dados e histórico de "${currentPelada.name}" serão removidos.`,
                    confirmLabel: 'Excluir Grupo',
                    danger: true,
                    onConfirm: async () => {
                      await deletePelada(currentPelada.id);
                      onClose();
                    },
                  })
                }
                className="w-full min-h-[46px] px-4 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-semibold text-sm flex items-center justify-center gap-2"
              >
                <Trash2 size={17} />
                <span>Excluir Grupo</span>
              </button>
            )}
          </div>
        </div>
      )}
    </BottomSheet>
  );
};
