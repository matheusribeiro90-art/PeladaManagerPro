import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
} from 'firebase/firestore';
import { APP_ID, auth, db } from '../services/firebase';
import { createInitialDemoData, DEMO_UID } from '../data/demoData';
import {
  generateInviteCode,
  type AppUser,
  type Pelada,
  type Player,
  type SportType,
  type ToastMessage,
} from '../types/pelada';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void | Promise<void>;
}

export interface CreatePeladaInput {
  name: string;
  sport: SportType;
  gameDay: number;
  startTime: string;
  endTime: string;
  location: string;
  court: string;
  maxPlayers: number;
  monthlyFee: number;
  avulsoPlans: { id: string; name: string; fee: number }[];
  paymentMethod: string;
}

interface PeladaContextValue {
  user: AppUser | null;
  loadingAuth: boolean;
  isDemoMode: boolean;
  peladas: Pelada[];
  allPlayers: Player[];
  selectedPeladaId: number | null;
  currentPelada: Pelada | null;
  peladaPlayers: Player[];
  isAdmin: boolean;
  isOwner: boolean;
  isVolley: boolean;
  showRatings: boolean;
  setShowRatings: (v: boolean) => void;
  setSelectedPeladaId: (id: number | null) => void;
  enterDemoMode: () => void;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  createPelada: (input: CreatePeladaInput) => Promise<Pelada | null>;
  joinPeladaByCode: (rawCode: string) => Promise<boolean>;
  updatePelada: (peladaId: number, patch: Partial<Pelada>) => Promise<void>;
  deletePelada: (peladaId: number) => Promise<void>;
  savePlayer: (player: Player) => Promise<void>;
  batchUpdatePlayers: (playersToUpdate: Player[]) => Promise<void>;
  deletePlayer: (playerId: number) => Promise<void>;
  toasts: ToastMessage[];
  notify: (message: string, variant?: ToastMessage['variant']) => void;
  dismissToast: (id: string) => void;
  confirmState: ConfirmOptions | null;
  askConfirm: (options: ConfirmOptions) => void;
  closeConfirm: () => void;
}

const PeladaContext = createContext<PeladaContextValue | null>(null);

export const PeladaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [isDemoMode, setIsDemoMode] = useState(false);

  const [allPeladas, setAllPeladas] = useState<Pelada[]>([]);
  const [allPlayers, setAllPlayers] = useState<Player[]>([]);
  const [selectedPeladaId, setSelectedPeladaId] = useState<number | null>(null);
  const [showRatings, setShowRatings] = useState(true);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null);

  const notify = useCallback((message: string, variant: ToastMessage['variant'] = 'success') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, variant }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const askConfirm = useCallback((options: ConfirmOptions) => {
    setConfirmState(options);
  }, []);

  const closeConfirm = useCallback(() => {
    setConfirmState(null);
  }, []);

  // Listen to Firebase Auth when not in Demo mode
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        setIsDemoMode(false);
        setUser({
          uid: fbUser.uid,
          email: fbUser.email || '',
          displayName: fbUser.displayName || undefined,
          isDemo: false,
        });
      } else {
        setUser((prev) => (prev?.isDemo ? prev : null));
      }
      setLoadingAuth(false);
    });
    return () => unsub();
  }, []);

  // Subscribe to Firestore when authenticated in real mode
  useEffect(() => {
    if (!user || isDemoMode) return;

    const peladasRef = collection(db, 'artifacts', APP_ID, 'public', 'data', 'peladas');
    const playersRef = collection(db, 'artifacts', APP_ID, 'public', 'data', 'players');

    const unsubPeladas = onSnapshot(
      peladasRef,
      (snap) => {
        const docs = snap.docs.map((d) => d.data() as Pelada);
        setAllPeladas(docs);
      },
      (err) => {
        console.error('Erro ao carregar peladas:', err);
        notify('Erro ao sincronizar grupos com o servidor.', 'error');
      }
    );

    const unsubPlayers = onSnapshot(
      playersRef,
      (snap) => {
        const docs = snap.docs.map((d) => d.data() as Player);
        setAllPlayers(docs);
      },
      (err) => {
        console.error('Erro ao carregar jogadores:', err);
      }
    );

    return () => {
      unsubPeladas();
      unsubPlayers();
    };
  }, [user, isDemoMode, notify]);

  const enterDemoMode = useCallback(() => {
    const seed = createInitialDemoData();
    setIsDemoMode(true);
    setAllPeladas(seed.peladas);
    setAllPlayers(seed.players);
    setUser({
      uid: DEMO_UID,
      email: 'demo@peladamanager.app',
      displayName: 'Modo Demonstração',
      isDemo: true,
    });
    setSelectedPeladaId(seed.peladas[0].id);
    notify('Modo Demonstração ativo — seus dados reais continuam intactos.', 'info');
  }, [notify]);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    setIsDemoMode(false);
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const registerWithEmail = useCallback(async (email: string, password: string) => {
    setIsDemoMode(false);
    await createUserWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const logout = useCallback(async () => {
    if (isDemoMode) {
      setIsDemoMode(false);
      setUser(null);
      setAllPeladas([]);
      setAllPlayers([]);
      setSelectedPeladaId(null);
      return;
    }
    await signOut(auth);
    setAllPeladas([]);
    setAllPlayers([]);
    setSelectedPeladaId(null);
  }, [isDemoMode]);

  const peladas = useMemo(() => {
    if (!user) return [];
    return allPeladas.filter(
      (p) => p.ownerId === user.uid || (p.members || []).includes(user.uid)
    );
  }, [allPeladas, user]);

  const currentPelada = useMemo(
    () => peladas.find((p) => p.id === selectedPeladaId) || null,
    [peladas, selectedPeladaId]
  );

  const peladaPlayers = useMemo(() => {
    if (!selectedPeladaId) return [];
    return allPlayers.filter((p) => Number(p.peladaId) === Number(selectedPeladaId));
  }, [allPlayers, selectedPeladaId]);

  const isOwner = Boolean(currentPelada && user && currentPelada.ownerId === user.uid);
  const isAdmin = Boolean(
    isOwner || (currentPelada && user && (currentPelada.admins || []).includes(user.uid))
  );
  const isVolley = String(currentPelada?.sport || 'volei').trim().toLowerCase() === 'volei';

  const createPelada = useCallback(
    async (input: CreatePeladaInput): Promise<Pelada | null> => {
      if (!user) return null;
      const id = Date.now();
      const newPelada: Pelada = {
        id,
        name: input.name.trim(),
        sport: input.sport,
        ownerId: user.uid,
        members: [user.uid],
        admins: [user.uid],
        inviteCode: generateInviteCode(6),
        adminCode: generateInviteCode(6),
        drawMode: 'balanced',
        gameDay: input.gameDay,
        startTime: input.startTime,
        endTime: input.endTime,
        location: input.location.trim(),
        court: input.court.trim(),
        maxPlayers: input.maxPlayers || 18,
        monthlyFee: Number(input.monthlyFee || 0),
        avulsoPlans: input.avulsoPlans,
        paymentMethod: input.paymentMethod.trim(),
        expenses: [],
        paymentLog: [],
        history: [],
        incompatibilities: [],
        botSendTime: '12:00',
        botDaysWeekly: 2,
        botDaysRenewal: 4,
      };

      if (isDemoMode) {
        setAllPeladas((prev) => [newPelada, ...prev]);
      } else {
        await setDoc(
          doc(db, 'artifacts', APP_ID, 'public', 'data', 'peladas', id.toString()),
          newPelada
        );
      }

      setSelectedPeladaId(id);
      notify(`Grupo "${newPelada.name}" criado!`);
      return newPelada;
    },
    [user, isDemoMode, notify]
  );

  const joinPeladaByCode = useCallback(
    async (rawCode: string): Promise<boolean> => {
      if (!user) return false;
      const code = rawCode.trim().toUpperCase();
      if (!code) return false;

      const target = allPeladas.find(
        (p) => String(p.inviteCode).toUpperCase() === code || String(p.adminCode).toUpperCase() === code
      );

      if (!target) {
        notify('Código não encontrado. Verifique com o organizador.', 'error');
        return false;
      }

      const joiningAsAdmin = String(target.adminCode).toUpperCase() === code;
      const members = Array.from(new Set([...(target.members || []), user.uid]));
      const admins = joiningAsAdmin
        ? Array.from(new Set([...(target.admins || [target.ownerId]), user.uid]))
        : target.admins || [target.ownerId];

      const updated: Pelada = { ...target, members, admins };

      if (isDemoMode) {
        setAllPeladas((prev) => prev.map((p) => (p.id === target.id ? updated : p)));
      } else {
        await setDoc(
          doc(db, 'artifacts', APP_ID, 'public', 'data', 'peladas', target.id.toString()),
          updated
        );
      }

      setSelectedPeladaId(target.id);
      notify(
        joiningAsAdmin
          ? `Você entrou em "${target.name}" como Administrador!`
          : `Você entrou em "${target.name}"!`
      );
      return true;
    },
    [user, allPeladas, isDemoMode, notify]
  );

  const updatePelada = useCallback(
    async (peladaId: number, patch: Partial<Pelada>) => {
      if (isDemoMode) {
        setAllPeladas((prev) =>
          prev.map((p) => (p.id === peladaId ? { ...p, ...patch } : p))
        );
        return;
      }
      await setDoc(
        doc(db, 'artifacts', APP_ID, 'public', 'data', 'peladas', peladaId.toString()),
        patch,
        { merge: true }
      );
    },
    [isDemoMode]
  );

  const deletePelada = useCallback(
    async (peladaId: number) => {
      if (isDemoMode) {
        setAllPeladas((prev) => prev.filter((p) => p.id !== peladaId));
        setAllPlayers((prev) => prev.filter((p) => Number(p.peladaId) !== Number(peladaId)));
      } else {
        await deleteDoc(doc(db, 'artifacts', APP_ID, 'public', 'data', 'peladas', peladaId.toString()));
      }
      if (selectedPeladaId === peladaId) {
        setSelectedPeladaId(null);
      }
      notify('Grupo excluído permanentemente.', 'info');
    },
    [isDemoMode, selectedPeladaId, notify]
  );

  const savePlayer = useCallback(
    async (player: Player) => {
      if (isDemoMode) {
        setAllPlayers((prev) => {
          const exists = prev.some((p) => p.id === player.id);
          return exists
            ? prev.map((p) => (p.id === player.id ? player : p))
            : [...prev, player];
        });
        return;
      }
      await setDoc(
        doc(db, 'artifacts', APP_ID, 'public', 'data', 'players', player.id.toString()),
        player,
        { merge: true }
      );
    },
    [isDemoMode]
  );

  const batchUpdatePlayers = useCallback(
    async (playersToUpdate: Player[]) => {
      if (playersToUpdate.length === 0) return;
      if (isDemoMode) {
        const map = new Map(playersToUpdate.map((p) => [p.id, p]));
        setAllPlayers((prev) => prev.map((p) => map.get(p.id) || p));
        return;
      }
      await Promise.all(
        playersToUpdate.map((p) =>
          setDoc(
            doc(db, 'artifacts', APP_ID, 'public', 'data', 'players', p.id.toString()),
            p,
            { merge: true }
          )
        )
      );
    },
    [isDemoMode]
  );

  const deletePlayer = useCallback(
    async (playerId: number) => {
      if (isDemoMode) {
        setAllPlayers((prev) => prev.filter((p) => p.id !== playerId));
        return;
      }
      await deleteDoc(doc(db, 'artifacts', APP_ID, 'public', 'data', 'players', playerId.toString()));
    },
    [isDemoMode]
  );

  const value: PeladaContextValue = {
    user,
    loadingAuth,
    isDemoMode,
    peladas,
    allPlayers,
    selectedPeladaId,
    currentPelada,
    peladaPlayers,
    isAdmin,
    isOwner,
    isVolley,
    showRatings,
    setShowRatings,
    setSelectedPeladaId,
    enterDemoMode,
    loginWithEmail,
    registerWithEmail,
    logout,
    createPelada,
    joinPeladaByCode,
    updatePelada,
    deletePelada,
    savePlayer,
    batchUpdatePlayers,
    deletePlayer,
    toasts,
    notify,
    dismissToast,
    confirmState,
    askConfirm,
    closeConfirm,
  };

  return <PeladaContext.Provider value={value}>{children}</PeladaContext.Provider>;
};

export function usePelada() {
  const ctx = useContext(PeladaContext);
  if (!ctx) throw new Error('usePelada deve ser usado dentro de PeladaProvider');
  return ctx;
}
