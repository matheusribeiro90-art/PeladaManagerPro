import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Bot,
  Settings,
  Shuffle,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react';
import { usePelada } from '../../context/PeladaContext';
import { DAYS_OF_WEEK, type ManageTab } from '../../types/pelada';
import { PlayersTab } from '../tabs/PlayersTab';
import { TeamsTab } from '../tabs/TeamsTab';
import { FinanceTab } from '../tabs/FinanceTab';
import { RankingHistoryTab } from '../tabs/RankingHistoryTab';
import { MvpTab } from '../tabs/MvpTab';
import { BotCommunicationTab } from '../tabs/BotCommunicationTab';
import { GroupSettingsSheet } from './GroupSettingsSheet';
import { PWAInstallButton, SoccerBallIcon, VolleyballIcon } from '../ui/Primitives';

interface NavItem {
  id: ManageTab;
  label: string;
  icon: React.FC<{ size?: number; className?: string }>;
  adminOnly?: boolean;
}

export const GroupWorkspace: React.FC = () => {
  const {
    currentPelada,
    isAdmin,
    isVolley,
    isDemoMode,
    setSelectedPeladaId,
  } = usePelada();

  const [activeTab, setActiveTab] = useState<ManageTab>('jogadores');
  const [settingsOpen, setSettingsOpen] = useState(false);

  const mvpEnabled = Boolean(currentPelada?.mvpVotingEnabled);

  useEffect(() => {
    if (activeTab === 'craque' && !mvpEnabled) {
      setActiveTab('ranking');
    }
  }, [activeTab, mvpEnabled]);

  const navItems: NavItem[] = useMemo(() => {
    const all: NavItem[] = [
      { id: 'jogadores', label: 'Jogadores', icon: Users },
      { id: 'times', label: 'Times', icon: Shuffle },
      { id: 'financeiro', label: 'Caixa', icon: Wallet, adminOnly: true },
      { id: 'ranking', label: 'Ranking', icon: Trophy },
      ...(mvpEnabled ? [{ id: 'craque' as ManageTab, label: 'Craque', icon: Award }] : []),
      { id: 'comunicacao', label: 'Bot', icon: Bot, adminOnly: true },
    ];
    return all.filter((item) => !item.adminOnly || isAdmin);
  }, [isAdmin, mvpEnabled]);

  if (!currentPelada) return null;

  const accentBg = isVolley ? 'bg-blue-700' : 'bg-emerald-700';
  const accentText = isVolley ? 'text-blue-700' : 'text-emerald-700';
  const accentSoft = isVolley ? 'bg-blue-50 text-blue-700' : 'bg-emerald-50 text-emerald-700';

  const currentTabTitle =
    navItems.find((n) => n.id === activeTab)?.label || 'Pelada Manager';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* Desktop Left Sidebar Rail */}
      <aside className="hidden md:flex md:w-64 lg:w-72 shrink-0 flex-col bg-white border-r border-slate-200/80 sticky top-0 h-screen">
        <div className="p-5 border-b border-slate-100">
          <button
            type="button"
            onClick={() => setSelectedPeladaId(null)}
            className="text-xs font-semibold text-slate-500 hover:text-slate-900 inline-flex items-center gap-1.5 mb-3 transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Todos os grupos</span>
          </button>

          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0 ${accentBg}`}>
              {isVolley ? <VolleyballIcon size={20} /> : <SoccerBallIcon size={20} />}
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-base font-bold text-slate-900 truncate">
                {currentPelada.name}
              </h1>
              <p className="text-xs text-slate-500 truncate">
                {DAYS_OF_WEEK[currentPelada.gameDay ?? 3]}
                {currentPelada.startTime ? ` · ${currentPelada.startTime}` : ''}
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? accentSoft
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 space-y-2.5">
          {isDemoMode && (
            <p className="text-[11px] text-slate-500 px-1">
              Modo Demo ativo · Dados locais de teste
            </p>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex-1 min-h-[44px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-2"
            >
              <Settings size={16} />
              <span>Definições</span>
            </button>
          </div>
          <div className="flex justify-stretch [&>button]:w-full">
            <PWAInstallButton compact />
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Compact Sticky Top Bar (52px height — respects 15% mobile sticky cap combined with 64px bottom bar) */}
        <header className="md:hidden sticky top-0 z-30 h-13 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-2 flex items-center justify-between gap-2 pt-safe">
          <button
            type="button"
            onClick={() => setSelectedPeladaId(null)}
            aria-label="Voltar aos grupos"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 shrink-0"
          >
            <ArrowLeft size={20} />
          </button>

          <div className="min-w-0 flex-1 text-center">
            <h1 className="font-display text-sm font-bold text-slate-900 truncate">
              {currentPelada.name}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Definições do grupo"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 shrink-0"
          >
            <Settings size={19} />
          </button>
        </header>

        {/* Desktop Content Header */}
        <div className="hidden md:flex items-center justify-between px-8 pt-7 pb-2 max-w-6xl w-full mx-auto">
          <div>
            <p className="text-xs font-medium text-slate-500">
              {currentPelada.location
                ? `${currentPelada.location}${currentPelada.court ? ` — Quadra ${currentPelada.court}` : ''}`
                : isVolley
                ? 'Gestão de Vôlei'
                : 'Gestão de Futebol'}
            </p>
            <h2 className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
              {currentTabTitle}
            </h2>
          </div>
        </div>

        {/* Active Tab Viewport */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-8 py-4 md:py-5 pb-24 md:pb-10">
          {activeTab === 'jogadores' && <PlayersTab />}
          {activeTab === 'times' && <TeamsTab onGoToTab={setActiveTab} />}
          {activeTab === 'financeiro' && isAdmin && <FinanceTab />}
          {activeTab === 'ranking' && <RankingHistoryTab />}
          {activeTab === 'craque' && mvpEnabled && <MvpTab />}
          {activeTab === 'comunicacao' && isAdmin && <BotCommunicationTab />}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Navegação principal"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/80 pb-safe"
      >
        <div
          className="grid items-center h-16 px-1"
          style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active ? accentText : 'text-slate-500'
                }`}
              >
                <Icon size={21} />
                <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <GroupSettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
};
