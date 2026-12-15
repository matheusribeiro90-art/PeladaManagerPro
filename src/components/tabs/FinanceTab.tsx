import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Plus,
  Receipt,
  RotateCcw,
  Settings2,
  Trash2,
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

type FinSubTab = 'receber' | 'despesas' | 'extrato';

function extractMonthYear(dateStr?: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('/');
  if (parts.length === 3) return `${parts[1]}/${parts[2]}`;
  return '';
}

function formatMonthLabel(mmYyyy: string): string {
  if (mmYyyy === 'all') return 'Todo período';
  const [mm, yyyy] = mmYyyy.split('/');
  const months = [
    'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
    'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
  ];
  const idx = Number(mm) - 1;
  return idx >= 0 && idx < 12 ? `${months[idx]} ${yyyy}` : mmYyyy;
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

  const [subTab, setSubTab] = useState<FinSubTab>('receber');
  const [monthFilter, setMonthFilter] = useState<string>(currentMonthKey);
  const [showValues, setShowValues] = useState(true);

  // Payment modal
  const [payPlayer, setPayPlayer] = useState<Player | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'Pix' | 'Dinheiro'>('Pix');

  // Expense form
  const [isExpenseOpen, setIsExpenseOpen] = useState(false);
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');

  // Fees editor
  const [isFeesOpen, setIsFeesOpen] = useState(false);
  const [monthlyFeeInput, setMonthlyFeeInput] = useState('');
  const [plansDraft, setPlansDraft] = useState<AvulsoPlan[]>([]);
  const [pixInput, setPixInput] = useState('');

  if (!currentPelada) return null;

  const accentBtn = isVolley
    ? 'bg-blue-700 hover:bg-blue-800 text-white'
    : 'bg-emerald-700 hover:bg-emerald-800 text-white';

  const expenses = currentPelada.expenses || [];
  const paymentLogs = currentPelada.paymentLog || [];

  const availableMonths = useMemo(() => {
    const set = new Set<string>([currentMonthKey]);
    expenses.forEach((e) => {
      const m = extractMonthYear(e.date);
      if (m) set.add(m);
    });
    paymentLogs.forEach((l) => {
      const m = extractMonthYear(l.date);
      if (m) set.add(m);
    });
    return Array.from(set).sort((a, b) => {
      const [ma, ya] = a.split('/').map(Number);
      const [mb, yb] = b.split('/').map(Number);
      return yb !== ya ? yb - ya : mb - ma;
    });
  }, [expenses, paymentLogs, currentMonthKey]);

  const filteredLogs = useMemo(() => {
    if (monthFilter === 'all') return paymentLogs;
    return paymentLogs.filter((l) => extractMonthYear(l.date) === monthFilter);
  }, [paymentLogs, monthFilter]);

  const filteredExpenses = useMemo(() => {
    if (monthFilter === 'all') return expenses;
    return expenses.filter((e) => extractMonthYear(e.date) === monthFilter);
  }, [expenses, monthFilter]);

  const debtors = useMemo(
    () =>
      peladaPlayers
        .filter((p) => Number(p.debt || 0) > 0)
        .sort((a, b) => Number(b.debt || 0) - Number(a.debt || 0)),
    [peladaPlayers]
  );

  const stats = useMemo(() => {
    const received = filteredLogs.reduce((s, l) => s + Number(l.amount || 0), 0);
    const spent = filteredExpenses.reduce((s, e) => s + Number(e.amount || 0), 0);
    const pending = debtors.reduce((s, p) => s + Number(p.debt || 0), 0);
    return {
      received,
      spent,
      balance: received - spent,
      pending,
    };
  }, [filteredLogs, filteredExpenses, debtors]);

  const mask = (val: number) => (showValues ? formatCurrency(val) : 'R$ •••••');

  const openPaymentModal = (player: Player) => {
    setPayPlayer(player);
    setPayAmount(String(Number(player.debt || 0).toFixed(2)));
    setPayMethod('Pix');
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payPlayer) return;
    const paidVal = Number(payAmount || 0);
    if (paidVal <= 0) {
      notify('Informe um valor válido.', 'error');
      return;
    }

    const currentDebt = Number(payPlayer.debt || 0);
    const remainingDebt = Math.max(0, Number((currentDebt - paidVal).toFixed(2)));
    const todayStr = new Date().toLocaleDateString('pt-BR');
    const prevDetails = payPlayer.debtDetails || [];

    const newLog: PaymentLogItem = {
      id: Date.now(),
      playerId: payPlayer.id,
      playerName: payPlayer.name,
      amount: paidVal,
      date: todayStr,
      method: payMethod,
      detailsPaid: remainingDebt === 0 ? prevDetails : [`Pagamento parcial (${payMethod})`],
    };

    const nextDetails =
      remainingDebt === 0
        ? []
        : [`Saldo restante após pagamento de R$ ${paidVal.toFixed(2)} em ${todayStr}`];

    await updatePelada(currentPelada.id, {
      paymentLog: [newLog, ...paymentLogs],
    });

    await savePlayer({
      ...payPlayer,
      debt: remainingDebt,
      debtDetails: nextDetails,
      paid: remainingDebt === 0,
      hasPlayedThisMonth: true,
    });

    setPayPlayer(null);
    notify(`Pagamento de ${formatCurrency(paidVal)} registrado para ${payPlayer.name}!`);
  };

  const handleForgiveAll = (player: Player) => {
    askConfirm({
      title: 'Perdoar pendência?',
      message: `Zerar a dívida de ${formatCurrency(player.debt || 0)} de ${player.name} sem registrar entrada no caixa?`,
      confirmLabel: 'Zerar Dívida',
      onConfirm: async () => {
        await savePlayer({
          ...player,
          debt: 0,
          debtDetails: [],
          paid: true,
        });
        notify(`Pendência de ${player.name} zerada.`, 'info');
      },
    });
  };

  const handleRevertPayment = (log: PaymentLogItem) => {
    askConfirm({
      title: 'Estornar pagamento?',
      message: `Remover ${formatCurrency(log.amount)} de ${log.playerName} do caixa e devolver o valor como pendência?`,
      confirmLabel: 'Estornar',
      danger: true,
      onConfirm: async () => {
        const player = peladaPlayers.find((p) => Number(p.id) === Number(log.playerId));
        if (player) {
          const nextDebt = Number((Number(player.debt || 0) + Number(log.amount || 0)).toFixed(2));
          const nextDetails = [
            ...(player.debtDetails || []),
            `Estorno (R$ ${Number(log.amount).toFixed(2)}): ${log.date}`,
          ];
          await savePlayer({
            ...player,
            debt: nextDebt,
            debtDetails: nextDetails,
            paid: false,
          });
        }
        await updatePelada(currentPelada.id, {
          paymentLog: paymentLogs.filter((item) => item.id !== log.id),
        });
        notify('Pagamento estornado com sucesso.', 'info');
      },
    });
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(expAmount || 0);
    if (!expDesc.trim() || val <= 0) {
      notify('Preencha descrição e valor da despesa.', 'error');
      return;
    }

    const item: ExpenseItem = {
      id: Date.now(),
      desc: expDesc.trim(),
      amount: val,
      date: new Date().toLocaleDateString('pt-BR'),
    };

    await updatePelada(currentPelada.id, {
      expenses: [item, ...expenses],
    });
    setExpDesc('');
    setExpAmount('');
    setIsExpenseOpen(false);
    notify('Despesa lançada no caixa.');
  };

  const handleDeleteExpense = (item: ExpenseItem) => {
    askConfirm({
      title: 'Remover despesa?',
      message: `Excluir "${item.desc}" (${formatCurrency(item.amount)}) do caixa?`,
      confirmLabel: 'Excluir',
      danger: true,
      onConfirm: async () => {
        await updatePelada(currentPelada.id, {
          expenses: expenses.filter((e) => e.id !== item.id),
        });
        notify('Despesa removida.', 'info');
      },
    });
  };

  const openFeesEditor = () => {
    setMonthlyFeeInput(String(currentPelada.monthlyFee || 0));
    setPlansDraft(getAvulsoPlans(currentPelada).map((p) => ({ ...p })));
    setPixInput(currentPelada.paymentMethod || '');
    setIsFeesOpen(true);
  };

  const handleSaveFees = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = plansDraft
      .filter((p) => p.name.trim())
      .map((p) => ({ ...p, name: p.name.trim(), fee: Number(p.fee || 0) }));
    await updatePelada(currentPelada.id, {
      monthlyFee: Number(monthlyFeeInput || 0),
      avulsoPlans: cleaned.length > 0 ? cleaned : [{ id: 'avulso', name: 'Avulso', fee: 0 }],
      paymentMethod: pixInput.trim(),
    });
    setIsFeesOpen(false);
    notify('Taxas e chave Pix atualizadas!');
  };

  const copyFinancialSummary = async () => {
    const lines = [
      `*Prestação de Contas — ${currentPelada.name}*`,
      `Período: ${formatMonthLabel(monthFilter)}`,
      ``,
      `Entradas: ${formatCurrency(stats.received)}`,
      `Despesas: ${formatCurrency(stats.spent)}`,
      `*Saldo em Caixa: ${formatCurrency(stats.balance)}*`,
      `Pendente a receber: ${formatCurrency(stats.pending)} (${debtors.length} jogadores)`,
    ];
    if (filteredExpenses.length > 0) {
      lines.push(``, `*Despesas:*`);
      filteredExpenses.forEach((e) => {
        lines.push(`- ${e.desc}: ${formatCurrency(e.amount)} (${e.date})`);
      });
    }
    await navigator.clipboard.writeText(lines.join('\n'));
    notify('Prestação de contas copiada!');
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
            <option value="all">Todo período</option>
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
            <span>Copiar resumo</span>
          </button>
          <button
            type="button"
            onClick={openFeesEditor}
            className="min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Settings2 size={15} />
            <span>Taxas e Pix</span>
          </button>
          <button
            type="button"
            onClick={() => setIsExpenseOpen(true)}
            className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${accentBtn}`}
          >
            <Plus size={17} />
            <span>Despesa</span>
          </button>
        </div>
      </div>

      {/* Financial KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-slate-300">Saldo em caixa</p>
          <p
            className={`font-mono tabular-nums text-xl sm:text-2xl font-bold mt-1 ${
              stats.balance >= 0 ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {mask(stats.balance)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5">
          <p className="text-xs text-slate-500">Recebido</p>
          <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-emerald-700 mt-1">
            {mask(stats.received)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5">
          <p className="text-xs text-slate-500">A receber ({debtors.length})</p>
          <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-amber-600 mt-1">
            {mask(stats.pending)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5">
          <p className="text-xs text-slate-500">Despesas</p>
          <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-red-600 mt-1">
            {mask(stats.spent)}
          </p>
        </div>
      </div>

      {/* Sub-tab Segmented Switcher */}
      <div className="grid grid-cols-3 p-1 bg-slate-200/70 rounded-xl max-w-md">
        {(
          [
            ['receber', `A Receber (${debtors.length})`],
            ['despesas', `Despesas (${filteredExpenses.length})`],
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

      {/* Sub-tab Content */}
      {subTab === 'receber' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
          {debtors.length === 0 ? (
            <div className="p-10 text-center">
              <CheckCircle2 size={32} className="text-emerald-600 mx-auto mb-2" />
              <p className="font-semibold text-slate-900">Tudo em dia!</p>
              <p className="text-sm text-slate-500 mt-1">
                Nenhum jogador com pagamento pendente no momento.
              </p>
            </div>
          ) : (
            debtors.map((p) => (
              <div
                key={p.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm sm:text-base text-slate-900 truncate">
                      {p.name}
                    </span>
                    <span className="font-mono tabular-nums text-sm font-bold text-red-600 shrink-0">
                      {mask(Number(p.debt || 0))}
                    </span>
                  </div>
                  {p.debtDetails && p.debtDetails.length > 0 && (
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {p.debtDetails.join(' · ')}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleForgiveAll(p)}
                    className="min-h-[42px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold whitespace-nowrap"
                  >
                    Perdoar
                  </button>
                  <button
                    type="button"
                    onClick={() => openPaymentModal(p)}
                    className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap ${accentBtn}`}
                  >
                    Dar Baixa
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'despesas' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
          {filteredExpenses.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Nenhuma despesa lançada neste período.
            </div>
          ) : (
            filteredExpenses.map((item) => (
              <div
                key={item.id}
                className="px-4 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-slate-900 truncate">{item.desc}</p>
                  <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                    {item.date}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono tabular-nums text-sm font-bold text-red-600">
                    -{mask(item.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteExpense(item)}
                    aria-label="Remover despesa"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'extrato' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
          {filteredLogs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Nenhum recebimento registrado neste período.
            </div>
          ) : (
            filteredLogs.map((log) => (
              <div
                key={log.id}
                className="px-4 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-slate-900 truncate">
                    {log.playerName}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {log.date} · {log.method || 'Pix'}
                    {log.detailsPaid?.[0] ? ` · ${log.detailsPaid[0]}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono tabular-nums text-sm font-bold text-emerald-700">
                    +{mask(log.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRevertPayment(log)}
                    aria-label="Estornar pagamento"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50"
                  >
                    <RotateCcw size={15} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Receive Payment BottomSheet */}
      <BottomSheet
        open={Boolean(payPlayer)}
        onClose={() => setPayPlayer(null)}
        title="Registrar Pagamento"
        subtitle={payPlayer ? `${payPlayer.name} · Pendência atual ${formatCurrency(payPlayer.debt || 0)}` : ''}
        footer={
          <button
            type="submit"
            form="pay-form"
            className={`w-full min-h-[48px] rounded-xl font-semibold text-sm ${accentBtn}`}
          >
            Confirmar Recebimento
          </button>
        }
      >
        <form id="pay-form" onSubmit={handleConfirmPayment} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Valor recebido (R$)
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              className="w-full min-h-[48px] px-4 rounded-xl bg-slate-50 border border-slate-200 font-mono tabular-nums text-lg font-bold text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Forma de pagamento
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['Pix', 'Dinheiro'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPayMethod(m)}
                  className={`min-h-[46px] rounded-xl border text-sm font-semibold transition-colors ${
                    payMethod === m
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </form>
      </BottomSheet>

      {/* Add Expense BottomSheet */}
      <BottomSheet
        open={isExpenseOpen}
        onClose={() => setIsExpenseOpen(false)}
        title="Nova Despesa"
        subtitle="Quadra, bolas, rede, arbitragem ou eventos"
        footer={
          <button
            type="submit"
            form="expense-form"
            className="w-full min-h-[48px] rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2"
          >
            <Receipt size={16} />
            <span>Lançar Despesa</span>
          </button>
        }
      >
        <form id="expense-form" onSubmit={handleAddExpense} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Descrição
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Aluguel da quadra — mês atual"
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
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
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 border border-slate-200 font-mono tabular-nums text-base font-bold text-slate-900"
            />
          </div>
        </form>
      </BottomSheet>

      {/* Fees & Pix Editor BottomSheet */}
      <BottomSheet
        open={isFeesOpen}
        onClose={() => setIsFeesOpen(false)}
        title="Taxas e Chave Pix"
        subtitle="Valores usados no fechamento de pelada e listas do WhatsApp"
        footer={
          <button
            type="submit"
            form="fees-form"
            className={`w-full min-h-[48px] rounded-xl font-semibold text-sm ${accentBtn}`}
          >
            Salvar Taxas
          </button>
        }
      >
        <form id="fees-form" onSubmit={handleSaveFees} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Mensalidade (R$)
            </label>
            <input
              type="number"
              min="0"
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
