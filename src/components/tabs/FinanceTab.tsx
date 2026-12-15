import React, { useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Calendar,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  RotateCcw,
  Settings2,
  SlidersHorizontal,
  Trash2,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { usePelada } from '../../context/PeladaContext';
import {
  formatCurrency,
  getAvulsoPlans,
  type AvulsoPlan,
  type ExpenseItem,
  type PaymentLogItem,
  type Player,
} from '../../types/pelada';
import { BottomSheet } from '../ui/Primitives';

type FinSubTab = 'caixa' | 'transacoes' | 'extrato';
type ManageMode = 'pay' | 'add' | 'refund' | 'set';

function getTxValue(item: ExpenseItem): number {
  return Number(item.value ?? item.amount ?? 0);
}

function getTxLabel(item: ExpenseItem): string {
  return item.description || item.desc || 'Transação';
}

function getTxType(item: ExpenseItem): 'in' | 'out' {
  return item.type === 'in' ? 'in' : 'out';
}

function getTxDateStr(item: ExpenseItem): string {
  if (item.date) return item.date;
  if (item.id && item.id > 100000000000) {
    return new Date(item.id).toLocaleDateString('pt-BR');
  }
  return '';
}

function extractMonthYear(dateStr?: string, fallbackTimestamp?: number): string {
  if (dateStr) {
    const clean = String(dateStr).split(',')[0].trim();
    const parts = clean.split('/');
    if (parts.length >= 3) {
      const mm = parts[1].padStart(2, '0');
      const yyyy = parts[2].substring(0, 4);
      if (mm.length === 2 && yyyy.length === 4) return `${mm}/${yyyy}`;
    }
  }
  if (fallbackTimestamp && fallbackTimestamp > 100000000000) {
    const d = new Date(fallbackTimestamp);
    if (!Number.isNaN(d.getTime())) {
      return `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    }
  }
  return '';
}

function formatMonthLabel(mmYyyy: string): string {
  if (mmYyyy === 'all') return 'Todo o histórico';
  const [mm, yyyy] = mmYyyy.split('/');
  const months = [
    'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
    'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
  ];
  const idx = Number(mm) - 1;
  return idx >= 0 && idx < 12 ? `${months[idx]} ${yyyy}` : mmYyyy;
}

function extractChargeAmount(
  detail: string,
  monthlyFee: number,
  avulsoPlans: AvulsoPlan[]
): number {
  const match = detail.match(/\(R\$\s*([\d.,]+)\)/);
  if (match) {
    return Number(match[1].replace(',', '.')) || 0;
  }
  const label = detail.split(':')[0].trim();
  if (label === 'Mensalidade') return Number(monthlyFee || 0);
  const matchedPlan = avulsoPlans.find((p) => p.name === label);
  return matchedPlan ? Number(matchedPlan.fee || 0) : 0;
}

export const FinanceTab: React.FC = () => {
  const {
    currentPelada,
    peladaPlayers,
    isVolley,
    updatePelada,
    savePlayer,
    notify,
    askConfirm,
  } = usePelada();

  const today = new Date();
  const currentMonthKey = `${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`;

  const [subTab, setSubTab] = useState<FinSubTab>('caixa');
  const [monthFilter, setMonthFilter] = useState<string>(currentMonthKey);
  const [showValues, setShowValues] = useState(true);
  const [showAllPlayersInCash, setShowAllPlayersInCash] = useState(false);

  // Manage player finance sheet (Gerir: Receber, Cobrar, Estornar, Ajustar)
  const [managePlayer, setManagePlayer] = useState<Player | null>(null);
  const [manageMode, setManageMode] = useState<ManageMode>('pay');
  const [manageAmount, setManageAmount] = useState('');
  const [manageDesc, setManageDesc] = useState('');
  const [manageMethod, setManageMethod] = useState<'Pix' | 'Dinheiro'>('Pix');
  const [selectedDetailIndices, setSelectedDetailIndices] = useState<number[]>([]);

  // Transaction form (Entrada / Saída)
  const [isTxOpen, setIsTxOpen] = useState(false);
  const [txType, setTxType] = useState<'out' | 'in'>('out');
  const [txDesc, setTxDesc] = useState('');
  const [txAmount, setTxAmount] = useState('');

  // Cash & Fees editor
  const [isFeesOpen, setIsFeesOpen] = useState(false);
  const [cashTotalInput, setCashTotalInput] = useState('');
  const [cashWasEdited, setCashWasEdited] = useState(false);
  const [monthlyFeeInput, setMonthlyFeeInput] = useState('');
  const [plansDraft, setPlansDraft] = useState<AvulsoPlan[]>([]);
  const [pixInput, setPixInput] = useState('');

  if (!currentPelada) return null;

  const accentBtn = isVolley
    ? 'bg-blue-700 hover:bg-blue-800 text-white'
    : 'bg-emerald-700 hover:bg-emerald-800 text-white';

  const avulsoPlans = useMemo(() => getAvulsoPlans(currentPelada), [currentPelada]);
  const transactions = currentPelada.expenses || [];
  const paymentLogs = currentPelada.paymentLog || [];

  const availableMonths = useMemo(() => {
    const set = new Set<string>([currentMonthKey]);
    transactions.forEach((tx) => {
      const m = extractMonthYear(tx.date, tx.id);
      if (m) set.add(m);
    });
    paymentLogs.forEach((log) => {
      const m = extractMonthYear(log.date, log.id);
      if (m) set.add(m);
    });
    return Array.from(set).sort((a, b) => {
      const [ma, ya] = a.split('/').map(Number);
      const [mb, yb] = b.split('/').map(Number);
      return yb !== ya ? yb - ya : mb - ma;
    });
  }, [transactions, paymentLogs, currentMonthKey]);

  const filteredTransactions = useMemo(() => {
    if (monthFilter === 'all') return transactions;
    return transactions.filter((tx) => extractMonthYear(tx.date, tx.id) === monthFilter);
  }, [transactions, monthFilter]);

  const filteredLogs = useMemo(() => {
    if (monthFilter === 'all') return paymentLogs;
    return paymentLogs.filter((log) => extractMonthYear(log.date, log.id) === monthFilter);
  }, [paymentLogs, monthFilter]);

  const debtors = useMemo(
    () =>
      peladaPlayers
        .filter((p) => Number(p.debt || 0) > 0)
        .sort((a, b) => Number(b.debt || 0) - Number(a.debt || 0)),
    [peladaPlayers]
  );

  // Players shown in "Caixa" tab (matches original app: debtors + mensalistas + played this month, or all)
  const cashPlayers = useMemo(() => {
    const base = showAllPlayersInCash
      ? peladaPlayers
      : peladaPlayers.filter(
          (p) => Number(p.debt || 0) > 0 || p.hasPlayedThisMonth || p.type === 'mensalista'
        );
    return [...base].sort((a, b) => {
      const debtDiff = Number(b.debt || 0) - Number(a.debt || 0);
      if (debtDiff !== 0) return debtDiff;
      return a.name.localeCompare(b.name, 'pt-BR');
    });
  }, [peladaPlayers, showAllPlayersInCash]);

  // Exact cash calculation compatible with peladamanager2 Firestore schema:
  // cash = currentPelada.currentCash + all(in transactions) - all(out transactions)
  const stats = useMemo(() => {
    const allIn = transactions.reduce(
      (s, tx) => s + (getTxType(tx) === 'in' ? getTxValue(tx) : 0),
      0
    );
    const allOut = transactions.reduce(
      (s, tx) => s + (getTxType(tx) === 'out' ? getTxValue(tx) : 0),
      0
    );
    const netTransactionsAll = allIn - allOut;
    const cashBalance = Number(currentPelada.currentCash || 0) + netTransactionsAll;

    const periodOut = filteredTransactions.reduce(
      (s, tx) => s + (getTxType(tx) === 'out' ? getTxValue(tx) : 0),
      0
    );
    const periodTxIn = filteredTransactions.reduce(
      (s, tx) => s + (getTxType(tx) === 'in' ? getTxValue(tx) : 0),
      0
    );
    const periodLogIn = filteredLogs.reduce(
      (s, l) => s + (!l.mode || l.mode === 'pay' ? Number(l.amount || 0) : 0),
      0
    );
    const pending = peladaPlayers.reduce((s, p) => s + Number(p.debt || 0), 0);

    return {
      cashBalance,
      netTransactionsAll,
      periodIn: periodLogIn + periodTxIn,
      periodOut,
      pending,
    };
  }, [currentPelada.currentCash, transactions, filteredTransactions, filteredLogs, peladaPlayers]);

  const mask = (val: number) => (showValues ? formatCurrency(val) : 'R$ •••••');

  const getPlanLabel = (player: Player) => {
    if (player.type === 'mensalista') return 'Mensalista';
    const matched = avulsoPlans.find((pl) => pl.id === player.type);
    return matched ? matched.name : player.type;
  };

  // Keep managePlayer synced with latest peladaPlayers when forgiving a single charge
  const liveManagePlayer = useMemo(
    () => (managePlayer ? peladaPlayers.find((p) => p.id === managePlayer.id) || managePlayer : null),
    [managePlayer, peladaPlayers]
  );

  const openManageModal = (player: Player, initialMode?: ManageMode) => {
    const hasDebt = Number(player.debt || 0) > 0;
    const mode = initialMode || (hasDebt ? 'pay' : 'add');
    setManagePlayer(player);
    setManageMode(mode);
    setManageAmount(mode === 'pay' && hasDebt ? String(Number(player.debt).toFixed(2)) : '');
    setManageDesc('');
    setManageMethod('Pix');
    setSelectedDetailIndices([]);
  };

  const handleToggleDetailSelect = (idx: number, player: Player) => {
    const details = player.debtDetails || [];
    const nextIndices = selectedDetailIndices.includes(idx)
      ? selectedDetailIndices.filter((i) => i !== idx)
      : [...selectedDetailIndices, idx];

    setSelectedDetailIndices(nextIndices);

    if (nextIndices.length === 0) {
      setManageAmount(Number(player.debt || 0) > 0 ? String(Number(player.debt).toFixed(2)) : '');
      return;
    }

    const sum = nextIndices.reduce(
      (acc, i) => acc + extractChargeAmount(details[i] || '', currentPelada.monthlyFee || 0, avulsoPlans),
      0
    );
    if (sum > 0) {
      setManageAmount(String(sum.toFixed(2)));
    }
  };

  const handleConfirmManage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveManagePlayer) return;

    const amt = Number(manageAmount || 0);
    if (manageMode !== 'set' && amt <= 0) {
      notify('Informe um valor maior que zero.', 'error');
      return;
    }
    if (manageMode === 'set' && amt < 0) {
      notify('O valor não pode ser negativo.', 'error');
      return;
    }

    let nextCash = Number(currentPelada.currentCash || 0);
    let nextDebt = Number(liveManagePlayer.debt || 0);
    let nextDetails = liveManagePlayer.debtDetails ? [...liveManagePlayer.debtDetails] : [];
    const todayDateStr = new Date().toLocaleDateString('pt-BR');
    let detailsStr = '';

    if (manageMode === 'pay') {
      nextCash = Number((nextCash + amt).toFixed(2));
      nextDebt = Math.max(0, Number((nextDebt - amt).toFixed(2)));
      if (nextDebt === 0) {
        const itemsLabel = nextDetails.map((d) => d.split(':')[0]).join(', ');
        detailsStr = itemsLabel
          ? `Quitação Total (${itemsLabel}) · ${manageMethod}`
          : `Quitação Total · ${manageMethod}`;
        nextDetails = [];
      } else if (selectedDetailIndices.length > 0) {
        const paidItems = selectedDetailIndices
          .map((idx) => (nextDetails[idx] || '').split(':')[0])
          .filter(Boolean);
        detailsStr = `${paidItems.join(' + ')} · ${manageMethod}`;
        nextDetails = nextDetails.filter((_, idx) => !selectedDetailIndices.includes(idx));
      } else {
        detailsStr = `Pagamento Parcial · ${manageMethod}`;
      }
    } else if (manageMode === 'add') {
      nextDebt = Number((nextDebt + amt).toFixed(2));
      const dDesc = manageDesc.trim() || 'Cobrança Manual';
      nextDetails.push(`${dDesc} (R$ ${amt.toFixed(2)}): ${todayDateStr}`);
      detailsStr = `Nova Cobrança: ${dDesc}`;
    } else if (manageMode === 'refund') {
      nextCash = Number((nextCash - amt).toFixed(2));
      nextDebt = Number((nextDebt + amt).toFixed(2));
      nextDetails.push(`Estorno (R$ ${amt.toFixed(2)}): ${todayDateStr}`);
      detailsStr = 'Estorno de valor';
    } else {
      nextDebt = Number(amt.toFixed(2));
      nextDetails = nextDebt === 0 ? [] : [`Ajuste manual (R$ ${nextDebt.toFixed(2)})`];
      detailsStr = 'Ajuste manual de Dívida';
    }

    const newLog: PaymentLogItem = {
      id: Date.now(),
      playerId: liveManagePlayer.id,
      playerName: liveManagePlayer.name,
      amount: amt,
      mode: manageMode,
      method: manageMode === 'pay' ? manageMethod : undefined,
      date: new Date().toLocaleString('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
      }),
      details: detailsStr,
    };

    await updatePelada(currentPelada.id, {
      currentCash: nextCash,
      paymentLog: [newLog, ...paymentLogs],
    });

    await savePlayer({
      ...liveManagePlayer,
      debt: nextDebt,
      debtDetails: nextDetails,
      paid: nextDebt === 0,
      hasPlayedThisMonth: true,
    });

    setManagePlayer(null);
    const actionFeedback: Record<ManageMode, string> = {
      pay: `Recebimento de ${formatCurrency(amt)} somado ao caixa!`,
      add: `Cobrança de ${formatCurrency(amt)} lançada para ${liveManagePlayer.name}.`,
      refund: `Estorno de ${formatCurrency(amt)} descontado do caixa.`,
      set: `Pendência de ${liveManagePlayer.name} ajustada para ${formatCurrency(nextDebt)}.`,
    };
    notify(actionFeedback[manageMode]);
  };

  const handleChargeMonthlySingle = async (player: Player) => {
    const fee = Number(currentPelada.monthlyFee || 0);
    if (fee <= 0) {
      notify('Defina o valor da mensalidade em "Caixa e Taxas" primeiro.', 'info');
      return;
    }
    const monthName = new Date().toLocaleString('pt-BR', { month: 'long' });
    const nextDebt = Number((Number(player.debt || 0) + fee).toFixed(2));
    const nextDetails = [
      ...(player.debtDetails || []),
      `Mensalidade (R$ ${fee.toFixed(2)}): ${monthName}`,
    ];
    await savePlayer({
      ...player,
      debt: nextDebt,
      debtDetails: nextDetails,
      paid: false,
      hasPlayedThisMonth: true,
    });
    notify(`Mensalidade (${formatCurrency(fee)}) lançada para ${player.name}.`);
  };

  const handleForgiveSingleCharge = (indexToRem: number) => {
    if (!liveManagePlayer) return;
    const details = liveManagePlayer.debtDetails || [];
    const target = details[indexToRem];
    if (!target) return;

    askConfirm({
      title: 'Isentar esta cobrança?',
      message: `Remover "${target}" de ${liveManagePlayer.name} sem registrar no caixa?`,
      confirmLabel: 'Isentar',
      onConfirm: async () => {
        const val = extractChargeAmount(target, currentPelada.monthlyFee || 0, avulsoPlans);
        const nextDebt = Math.max(0, Number((Number(liveManagePlayer.debt || 0) - val).toFixed(2)));
        const nextDetails = details.filter((_, idx) => idx !== indexToRem);
        await savePlayer({
          ...liveManagePlayer,
          debt: nextDebt,
          debtDetails: nextDetails,
          paid: nextDebt === 0,
        });
        setSelectedDetailIndices([]);
        if (nextDebt === 0) {
          setManagePlayer(null);
        } else {
          setManageAmount(String(nextDebt.toFixed(2)));
        }
        notify('Cobrança isentada.', 'info');
      },
    });
  };

  const handleForgiveAll = (player: Player) => {
    askConfirm({
      title: 'Isentar toda a pendência?',
      message: `Zerar a dívida de ${formatCurrency(player.debt || 0)} de ${player.name} sem registrar entrada no caixa?`,
      confirmLabel: 'Zerar Dívida',
      onConfirm: async () => {
        await savePlayer({
          ...player,
          debt: 0,
          debtDetails: [],
          paid: true,
        });
        setManagePlayer(null);
        notify(`Pendência de ${player.name} zerada.`, 'info');
      },
    });
  };

  const handleRevertPayment = (log: PaymentLogItem) => {
    askConfirm({
      title: 'Estornar lançamento?',
      message: `Reverter ${formatCurrency(log.amount)} de ${log.playerName} e atualizar o caixa e a dívida?`,
      confirmLabel: 'Estornar',
      danger: true,
      onConfirm: async () => {
        const player = peladaPlayers.find(
          (p) =>
            (log.playerId !== undefined && Number(p.id) === Number(log.playerId)) ||
            p.name === log.playerName
        );
        let nextCash = Number(currentPelada.currentCash || 0);
        const mode = log.mode || 'pay';

        if (mode === 'pay') {
          nextCash = Number((nextCash - Number(log.amount || 0)).toFixed(2));
          if (player) {
            const nextDebt = Number((Number(player.debt || 0) + Number(log.amount || 0)).toFixed(2));
            await savePlayer({
              ...player,
              debt: nextDebt,
              debtDetails: [
                ...(player.debtDetails || []),
                `Estorno (R$ ${Number(log.amount).toFixed(2)}): ${log.date}`,
              ],
              paid: false,
            });
          }
        } else if (mode === 'refund') {
          nextCash = Number((nextCash + Number(log.amount || 0)).toFixed(2));
          if (player) {
            const nextDebt = Math.max(
              0,
              Number((Number(player.debt || 0) - Number(log.amount || 0)).toFixed(2))
            );
            await savePlayer({
              ...player,
              debt: nextDebt,
              paid: nextDebt === 0,
            });
          }
        } else if (mode === 'add' && player) {
          const nextDebt = Math.max(
            0,
            Number((Number(player.debt || 0) - Number(log.amount || 0)).toFixed(2))
          );
          await savePlayer({
            ...player,
            debt: nextDebt,
            paid: nextDebt === 0,
          });
        }

        await updatePelada(currentPelada.id, {
          currentCash: nextCash,
          paymentLog: paymentLogs.filter((item) => item.id !== log.id),
        });
        notify('Lançamento estornado com sucesso.', 'info');
      },
    });
  };

  const openTransactionSheet = (type: 'out' | 'in') => {
    setTxType(type);
    setTxDesc('');
    setTxAmount('');
    setIsTxOpen(true);
  };

  const handleAddTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(txAmount || 0);
    if (!txDesc.trim() || val <= 0) {
      notify('Preencha descrição e valor.', 'error');
      return;
    }

    // Compatible with both peladamanager2 (description/value/type) and new app
    const item: ExpenseItem = {
      id: Date.now(),
      description: txDesc.trim(),
      value: val,
      type: txType,
      date: new Date().toLocaleDateString('pt-BR'),
    };

    await updatePelada(currentPelada.id, {
      expenses: [item, ...transactions],
    });
    setTxDesc('');
    setTxAmount('');
    setIsTxOpen(false);
    notify(txType === 'in' ? 'Entrada lançada no caixa!' : 'Saída lançada no caixa.');
  };

  const handleDeleteTransaction = (item: ExpenseItem) => {
    const label = getTxLabel(item);
    const val = getTxValue(item);
    askConfirm({
      title: 'Remover transação?',
      message: `Excluir "${label}" (${formatCurrency(val)}) do caixa?`,
      confirmLabel: 'Excluir',
      danger: true,
      onConfirm: async () => {
        await updatePelada(currentPelada.id, {
          expenses: transactions.filter((e) => e.id !== item.id),
        });
        notify('Transação removida.', 'info');
      },
    });
  };

  const openFeesEditor = () => {
    setCashTotalInput(String(Number(stats.cashBalance.toFixed(2))));
    setCashWasEdited(false);
    setMonthlyFeeInput(String(currentPelada.monthlyFee || 0));
    setPlansDraft(avulsoPlans.map((p) => ({ ...p })));
    setPixInput(currentPelada.paymentMethod || '');
    setIsFeesOpen(true);
  };

  const handleSaveFeesAndCash = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = plansDraft
      .filter((p) => p.name.trim())
      .map((p) => ({ ...p, name: p.name.trim(), fee: Number(p.fee || 0) }));

    const desiredTotalCash = Number(cashTotalInput || 0);
    // Preserve exact original currentCash formula: cash = currentCash + (allIn - allOut)
    const nextBaseCash = cashWasEdited
      ? Number((desiredTotalCash - stats.netTransactionsAll).toFixed(2))
      : Number(currentPelada.currentCash || 0);

    await updatePelada(currentPelada.id, {
      currentCash: nextBaseCash,
      monthlyFee: Number(monthlyFeeInput || 0),
      avulsoPlans: cleaned.length > 0 ? cleaned : [{ id: 'avulso', name: 'Avulso', fee: 0 }],
      paymentMethod: pixInput.trim(),
    });
    setIsFeesOpen(false);
    notify('Caixa, taxas e chave Pix atualizados!');
  };

  const handleTurnMonth = () => {
    const fee = Number(monthlyFeeInput || currentPelada.monthlyFee || 0);
    askConfirm({
      title: 'Virar o mês agora?',
      message: `Lançar a mensalidade de ${formatCurrency(fee)} para todos os mensalistas ativos no Caixa e zerar a marcação do mês para os demais?`,
      confirmLabel: 'Virar Mês',
      onConfirm: async () => {
        const monthName = new Date().toLocaleString('pt-BR', { month: 'long' });
        await Promise.all(
          peladaPlayers.map((p) => {
            if (p.type === 'mensalista' && p.admStatus !== 'adm-isento' && fee > 0) {
              const nextDebt = Number((Number(p.debt || 0) + fee).toFixed(2));
              const nextDetails = [
                ...(p.debtDetails || []),
                `Mensalidade (R$ ${fee.toFixed(2)}): ${monthName}`,
              ];
              return savePlayer({
                ...p,
                debt: nextDebt,
                debtDetails: nextDetails,
                paid: false,
                hasPlayedThisMonth: true,
              });
            }
            return savePlayer({
              ...p,
              hasPlayedThisMonth: false,
            });
          })
        );
        setIsFeesOpen(false);
        notify('Mês virado! Mensalidades lançadas no Caixa.');
      },
    });
  };

  const copyFinancialSummary = async () => {
    const lines = [
      `*Prestação de Contas — ${currentPelada.name}*`,
      `Período: ${formatMonthLabel(monthFilter)}`,
      ``,
      `*Saldo Atual em Caixa: ${formatCurrency(stats.cashBalance)}*`,
      `Entradas no período: ${formatCurrency(stats.periodIn)}`,
      `Saídas no período: ${formatCurrency(stats.periodOut)}`,
      `Pendente a receber: ${formatCurrency(stats.pending)} (${debtors.length} jogadores)`,
    ];
    if (filteredTransactions.length > 0) {
      lines.push(``, `*Transações do Período:*`);
      filteredTransactions.forEach((tx) => {
        const sign = getTxType(tx) === 'in' ? '+' : '-';
        const dStr = getTxDateStr(tx);
        lines.push(`${sign} ${getTxLabel(tx)}: ${formatCurrency(getTxValue(tx))}${dStr ? ` (${dStr})` : ''}`);
      });
    }
    await navigator.clipboard.writeText(lines.join('\n'));
    notify('Prestação de contas copiada!');
  };

  const modeBadgeLabel = (mode?: PaymentLogItem['mode']) => {
    if (!mode || mode === 'pay') return { text: 'Recebimento', color: 'text-emerald-700', sign: '+' };
    if (mode === 'refund') return { text: 'Estorno', color: 'text-red-600', sign: '-' };
    if (mode === 'add') return { text: 'Cobrança', color: 'text-amber-700', sign: '' };
    return { text: 'Ajuste', color: 'text-slate-600', sign: '' };
  };

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:border-blue-600"
          >
            <option value="all">Todo o histórico</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowValues((v) => !v)}
            aria-label={showValues ? 'Ocultar valores' : 'Mostrar valores'}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center"
          >
            {showValues ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={copyFinancialSummary}
            className="min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Copy size={15} />
            <span>Resumo</span>
          </button>
          <button
            type="button"
            onClick={openFeesEditor}
            className="min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Settings2 size={15} />
            <span>Caixa e Taxas</span>
          </button>
          <button
            type="button"
            onClick={() => openTransactionSheet('out')}
            className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${accentBtn}`}
          >
            <Plus size={17} />
            <span>Transação</span>
          </button>
        </div>
      </div>

      {/* Financial KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="col-span-2 lg:col-span-1 bg-slate-900 text-white rounded-2xl p-4 sm:p-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-slate-300">Saldo atual em caixa</p>
            <p
              className={`font-mono tabular-nums text-2xl font-bold mt-1 ${
                stats.cashBalance >= 0 ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {mask(stats.cashBalance)}
            </p>
          </div>
          <button
            type="button"
            onClick={openFeesEditor}
            className="min-h-[38px] px-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
            title="Definir quanto tem no caixa hoje"
          >
            <Pencil size={13} />
            <span>Ajustar</span>
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5">
          <p className="text-xs text-slate-500">
            Entradas {monthFilter !== 'all' ? `(${formatMonthLabel(monthFilter)})` : ''}
          </p>
          <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-emerald-700 mt-1">
            {mask(stats.periodIn)}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5">
          <p className="text-xs text-slate-500">
            Saídas {monthFilter !== 'all' ? `(${formatMonthLabel(monthFilter)})` : ''}
          </p>
          <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-red-600 mt-1">
            {mask(stats.periodOut)}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5">
          <p className="text-xs text-slate-500">Pendências ({debtors.length})</p>
          <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-amber-600 mt-1">
            {mask(stats.pending)}
          </p>
        </div>
      </div>

      {/* Sub-tab Segmented Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid grid-cols-3 p-1 bg-slate-200/70 rounded-xl w-full sm:max-w-md">
          {(
            [
              ['caixa', `Caixa (${cashPlayers.length})`],
              ['transacoes', `Transações (${filteredTransactions.length})`],
              ['extrato', `Extrato (${filteredLogs.length})`],
            ] as Array<[FinSubTab, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSubTab(key)}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap px-2 ${
                subTab === key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {subTab === 'caixa' && (
          <button
            type="button"
            onClick={() => setShowAllPlayersInCash((v) => !v)}
            className="text-xs font-semibold text-slate-600 hover:text-slate-900 underline underline-offset-2 py-1"
          >
            {showAllPlayersInCash
              ? 'Mostrar só ativos/pendentes'
              : `Ver todos os ${peladaPlayers.length} jogadores`}
          </button>
        )}
      </div>

      {/* SUB-TAB 1: CAIXA (Jogadores) */}
      {subTab === 'caixa' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
          {cashPlayers.length === 0 ? (
            <div className="p-10 text-center">
              <CheckCircle2 size={32} className="text-emerald-600 mx-auto mb-2" />
              <p className="font-semibold text-slate-900">Nenhum jogador no caixa ainda</p>
              <p className="text-sm text-slate-500 mt-1">
                Cadastre mensalistas ou clique em "Ver todos os jogadores" para lançar cobranças.
              </p>
            </div>
          ) : (
            cashPlayers.map((p) => {
              const debtVal = Number(p.debt || 0);
              const isPaid = debtVal === 0;
              const canQuickChargeMonth =
                p.type === 'mensalista' &&
                p.admStatus !== 'adm-isento' &&
                !p.hasPlayedThisMonth &&
                Number(currentPelada.monthlyFee || 0) > 0;

              return (
                <div
                  key={p.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                        isPaid ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'
                      }`}
                    >
                      {isPaid ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-semibold text-sm sm:text-base text-slate-900 truncate">
                          {p.name}
                        </span>
                        <span className="text-xs text-slate-400">· {getPlanLabel(p)}</span>
                        {!isPaid ? (
                          <span className="font-mono tabular-nums text-sm font-bold text-red-600 shrink-0">
                            {mask(debtVal)}
                          </span>
                        ) : (
                          <span className="text-xs font-semibold text-emerald-700">Em dia</span>
                        )}
                      </div>
                      {p.debtDetails && p.debtDetails.length > 0 && (
                        <ul className="mt-1.5 space-y-1">
                          {p.debtDetails.map((det, idx) => (
                            <li
                              key={`${det}-${idx}`}
                              className="text-xs text-slate-500 leading-snug break-words flex items-start gap-1.5"
                            >
                              <span className="text-slate-300 select-none shrink-0">•</span>
                              <span>{det}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    {canQuickChargeMonth && (
                      <button
                        type="button"
                        onClick={() => handleChargeMonthlySingle(p)}
                        className="min-h-[42px] px-3 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/70 text-xs font-semibold whitespace-nowrap transition-colors"
                      >
                        + Cobrar mês
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openManageModal(p)}
                      className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                        isPaid
                          ? 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                          : accentBtn
                      }`}
                    >
                      <SlidersHorizontal size={14} />
                      <span>Gerir</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* SUB-TAB 2: TRANSAÇÕES (Entradas e Saídas extras) */}
      {subTab === 'transacoes' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openTransactionSheet('out')}
              className="min-h-[42px] px-3.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200/70 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <ArrowDownCircle size={15} />
              <span>Nova Saída / Despesa</span>
            </button>
            <button
              type="button"
              onClick={() => openTransactionSheet('in')}
              className="min-h-[42px] px-3.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/70 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <ArrowUpCircle size={15} />
              <span>Nova Entrada Extra</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
            {filteredTransactions.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Nenhuma entrada ou saída extra lançada neste período.
              </div>
            ) : (
              filteredTransactions.map((item) => {
                const isIn = getTxType(item) === 'in';
                const val = getTxValue(item);
                const dateStr = getTxDateStr(item);
                return (
                  <div
                    key={item.id}
                    className="px-4 py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          isIn ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'
                        }`}
                      >
                        {isIn ? <ArrowUpCircle size={16} /> : <ArrowDownCircle size={16} />}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-slate-900 truncate">
                          {getTxLabel(item)}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                          {isIn ? 'Entrada' : 'Saída'}
                          {dateStr ? ` · ${dateStr}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-mono tabular-nums text-sm font-bold ${
                          isIn ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {isIn ? '+' : '-'}
                        {mask(val)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteTransaction(item)}
                        aria-label="Remover transação"
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: EXTRATO (Histórico de pagamentos de jogadores) */}
      {subTab === 'extrato' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
          {filteredLogs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Nenhuma movimentação de jogador registrada neste período.
            </div>
          ) : (
            filteredLogs.map((log) => {
              const badge = modeBadgeLabel(log.mode);
              const detailText = log.details || log.detailsPaid?.[0] || log.method || '';
              return (
                <div
                  key={log.id}
                  className="px-4 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-sm text-slate-900 truncate">
                        {log.playerName}
                      </p>
                      <span className={`text-[11px] font-semibold ${badge.color}`}>
                        {badge.text}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {log.date}
                      {detailText ? ` · ${detailText}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`font-mono tabular-nums text-sm font-bold ${badge.color}`}>
                      {badge.sign}
                      {mask(log.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRevertPayment(log)}
                      aria-label="Estornar lançamento"
                      title="Estornar lançamento"
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50"
                    >
                      <RotateCcw size={15} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* GERIR PLAYER FINANCE BOTTOMSHEET */}
      <BottomSheet
        open={Boolean(liveManagePlayer)}
        onClose={() => setManagePlayer(null)}
        title={liveManagePlayer ? `Gerir · ${liveManagePlayer.name}` : 'Gerir Jogador'}
        subtitle={
          liveManagePlayer
            ? `Pendência atual: ${formatCurrency(liveManagePlayer.debt || 0)} · ${getPlanLabel(liveManagePlayer)}`
            : ''
        }
        footer={
          <div className="space-y-2">
            <button
              type="submit"
              form="manage-player-fin-form"
              className={`w-full min-h-[48px] rounded-xl font-semibold text-sm ${accentBtn}`}
            >
              {manageMode === 'pay'
                ? 'Confirmar Recebimento no Caixa'
                : manageMode === 'add'
                ? 'Lançar Nova Cobrança'
                : manageMode === 'refund'
                ? 'Confirmar Estorno do Caixa'
                : 'Salvar Novo Valor de Dívida'}
            </button>
            {liveManagePlayer && Number(liveManagePlayer.debt || 0) > 0 && (
              <button
                type="button"
                onClick={() => handleForgiveAll(liveManagePlayer)}
                className="w-full min-h-[42px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors"
              >
                Isentar toda a dívida (zerar sem somar no caixa)
              </button>
            )}
          </div>
        }
      >
        {liveManagePlayer && (
          <form id="manage-player-fin-form" onSubmit={handleConfirmManage} className="space-y-4">
            {/* 4 Operation Modes */}
            <div className="grid grid-cols-4 p-1 bg-slate-100 rounded-xl gap-1">
              {(
                [
                  ['pay', 'Receber'],
                  ['add', 'Cobrar'],
                  ['refund', 'Estornar'],
                  ['set', 'Ajustar'],
                ] as Array<[ManageMode, string]>
              ).map(([modeKey, label]) => (
                <button
                  key={modeKey}
                  type="button"
                  onClick={() => {
                    setManageMode(modeKey);
                    setSelectedDetailIndices([]);
                    if (modeKey === 'pay' || modeKey === 'set') {
                      setManageAmount(
                        Number(liveManagePlayer.debt || 0) > 0
                          ? String(Number(liveManagePlayer.debt).toFixed(2))
                          : ''
                      );
                    } else {
                      setManageAmount('');
                    }
                  }}
                  className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                    manageMode === modeKey
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Existing debt details (interactive in pay mode + individual forgive) */}
            {liveManagePlayer.debtDetails && liveManagePlayer.debtDetails.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-600">
                  {manageMode === 'pay'
                    ? 'Cobranças em aberto (toque para pagar itens específicos):'
                    : 'Cobranças em aberto:'}
                </p>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {liveManagePlayer.debtDetails.map((det, idx) => {
                    const selected = selectedDetailIndices.includes(idx);
                    return (
                      <div
                        key={`${det}-${idx}`}
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs transition-colors ${
                          selected
                            ? 'bg-blue-50 border-blue-400 text-blue-900 font-semibold'
                            : 'bg-slate-50 border-slate-200/80 text-slate-700'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            manageMode === 'pay' && handleToggleDetailSelect(idx, liveManagePlayer)
                          }
                          className="text-left flex-1 leading-snug break-words"
                        >
                          {det}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleForgiveSingleCharge(idx)}
                          aria-label="Isentar cobrança"
                          title="Isentar este item"
                          className="p-1 text-slate-400 hover:text-red-600 shrink-0"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Description for manual charge */}
            {manageMode === 'add' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Descrição da cobrança
                </label>
                <input
                  type="text"
                  placeholder="Ex: Camiseta, Avulso, Churrasco..."
                  value={manageDesc}
                  onChange={(e) => setManageDesc(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                />
              </div>
            )}

            {/* Amount */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {manageMode === 'pay'
                  ? 'Valor recebido (R$)'
                  : manageMode === 'add'
                  ? 'Valor a cobrar (R$)'
                  : manageMode === 'refund'
                  ? 'Valor a estornar do caixa (R$)'
                  : 'Novo saldo devedor total (R$)'}
              </label>
              <input
                type="number"
                step="0.01"
                min={manageMode === 'set' ? '0' : '0.01'}
                required
                placeholder="0.00"
                value={manageAmount}
                onChange={(e) => setManageAmount(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-xl bg-slate-50 border border-slate-200 font-mono tabular-nums text-lg font-bold text-slate-900"
              />
            </div>

            {/* Method selector for pay mode */}
            {manageMode === 'pay' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Forma de pagamento
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['Pix', 'Dinheiro'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setManageMethod(m)}
                      className={`min-h-[44px] rounded-xl border text-sm font-semibold transition-colors ${
                        manageMethod === m
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </form>
        )}
      </BottomSheet>

      {/* ADD TRANSACTION (SAÍDA / ENTRADA) BOTTOMSHEET */}
      <BottomSheet
        open={isTxOpen}
        onClose={() => setIsTxOpen(false)}
        title={txType === 'in' ? 'Nova Entrada no Caixa' : 'Nova Saída / Despesa'}
        subtitle="Entradas somam e saídas descontam automaticamente do Saldo em Caixa"
        footer={
          <button
            type="submit"
            form="transaction-form"
            className={`w-full min-h-[48px] rounded-xl text-white font-semibold text-sm inline-flex items-center justify-center gap-2 ${
              txType === 'in'
                ? 'bg-emerald-700 hover:bg-emerald-800'
                : 'bg-red-600 hover:bg-red-700'
            }`}
          >
            {txType === 'in' ? <ArrowUpCircle size={17} /> : <ArrowDownCircle size={17} />}
            <span>{txType === 'in' ? 'Lançar Entrada' : 'Lançar Saída'}</span>
          </button>
        }
      >
        <form id="transaction-form" onSubmit={handleAddTransaction} className="space-y-4">
          <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setTxType('out')}
              className={`min-h-[42px] rounded-lg text-xs font-semibold transition-colors ${
                txType === 'out' ? 'bg-white text-red-600 shadow-xs' : 'text-slate-600'
              }`}
            >
              Saída (Despesa)
            </button>
            <button
              type="button"
              onClick={() => setTxType('in')}
              className={`min-h-[42px] rounded-lg text-xs font-semibold transition-colors ${
                txType === 'in' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              Entrada Extra
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Descrição
            </label>
            <input
              type="text"
              required
              placeholder={
                txType === 'in'
                  ? 'Ex: Patrocínio, venda de camiseta, sobra...'
                  : 'Ex: Aluguel da quadra, bola nova, rede...'
              }
              value={txDesc}
              onChange={(e) => setTxDesc(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Valor (R$)
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              placeholder="0.00"
              value={txAmount}
              onChange={(e) => setTxAmount(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 border border-slate-200 font-mono tabular-nums text-base font-bold text-slate-900"
            />
          </div>
        </form>
      </BottomSheet>

      {/* CAIXA, TAXAS, PIX & VIRAR MÊS BOTTOMSHEET */}
      <BottomSheet
        open={isFeesOpen}
        onClose={() => setIsFeesOpen(false)}
        title="Caixa, Taxas e Virar Mês"
        subtitle="Ajuste o valor atual em caixa, taxas e chave Pix do grupo"
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleTurnMonth}
              className="min-h-[48px] px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold text-sm inline-flex items-center justify-center gap-1.5"
            >
              <Calendar size={16} />
              <span>Virar Mês</span>
            </button>
            <button
              type="submit"
              form="fees-form"
              className={`min-h-[48px] px-3 rounded-xl font-semibold text-sm ${accentBtn}`}
            >
              Salvar Valores
            </button>
          </div>
        }
      >
        <form id="fees-form" onSubmit={handleSaveFeesAndCash} className="space-y-4">
          {/* Direct Cash Balance Control */}
          <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-2">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Wallet size={14} className="text-emerald-400" />
              <span>Quanto tem no caixa hoje? (R$)</span>
            </label>
            <input
              type="number"
              step="0.01"
              value={cashTotalInput}
              onChange={(e) => {
                setCashTotalInput(e.target.value);
                setCashWasEdited(true);
              }}
              className="w-full min-h-[48px] px-3.5 rounded-xl bg-white/10 border border-white/15 font-mono tabular-nums text-xl font-bold text-emerald-300 focus:outline-none focus:border-emerald-400"
            />
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Sincronizado com o campo de caixa do seu Firebase. Você pode informar o valor exato
              que já existe em caixa hoje.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Mensalidade (R$)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={monthlyFeeInput}
              onChange={(e) => setMonthlyFeeInput(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-sm font-bold text-slate-900"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">Planos de Avulso</label>
              <button
                type="button"
                onClick={() =>
                  setPlansDraft((prev) => [
                    ...prev,
                    { id: `avulso_${Date.now()}`, name: 'Avulso Extra', fee: 25 },
                  ])
                }
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                + Adicionar plano
              </button>
            </div>
            {plansDraft.map((pl, idx) => (
              <div key={pl.id} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  value={pl.name}
                  onChange={(e) =>
                    setPlansDraft((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                    )
                  }
                  className="col-span-6 min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={pl.fee}
                  onChange={(e) =>
                    setPlansDraft((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, fee: Number(e.target.value) } : item
                      )
                    )
                  }
                  className="col-span-4 min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 font-mono text-sm"
                />
                <button
                  type="button"
                  disabled={plansDraft.length <= 1}
                  onClick={() => setPlansDraft((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-2 min-h-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600 disabled:opacity-30"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Chave Pix / Instruções
            </label>
            <input
              type="text"
              placeholder="CPF, e-mail ou telefone"
              value={pixInput}
              onChange={(e) => setPixInput(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
            />
          </div>
        </form>
      </BottomSheet>
    </div>
  );
};
