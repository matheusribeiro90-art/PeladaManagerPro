import React, { useEffect, useState } from 'react';
import { PeladaProvider, usePelada } from './context/PeladaContext';
import { AuthScreen } from './components/auth/AuthScreen';
import { GroupsHub } from './components/groups/GroupsHub';
import { GroupWorkspace } from './components/groups/GroupWorkspace';
import { PrivacyPolicyPage } from './components/legal/PrivacyPolicyPage';
import { PublicMvpVotePage } from './components/mvp/PublicMvpVotePage';
import {
  ConfirmDialog,
  OfflineBanner,
  ToastStack,
} from './components/ui/Primitives';

const isPrivacyRoute = () => {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.replace(/\/+$/, '');
  return path === '/privacidade' || window.location.hash === '#privacidade';
};

const parseVoteRoute = (): { peladaId: number; roundId: number } | null => {
  if (typeof window === 'undefined') return null;
  const hashMatch = window.location.hash.match(/^#votar\/(\d+)\/(\d+)/);
  if (hashMatch) {
    return { peladaId: Number(hashMatch[1]), roundId: Number(hashMatch[2]) };
  }
  const pathMatch = window.location.pathname.match(/^\/votar\/(\d+)\/(\d+)/);
  if (pathMatch) {
    return { peladaId: Number(pathMatch[1]), roundId: Number(pathMatch[2]) };
  }
  return null;
};

const AppRouter: React.FC = () => {
  const { user, loadingAuth, currentPelada } = usePelada();
  const [showPrivacy, setShowPrivacy] = useState<boolean>(isPrivacyRoute);
  const [voteRoute, setVoteRoute] = useState<{ peladaId: number; roundId: number } | null>(
    parseVoteRoute
  );

  useEffect(() => {
    const syncRoute = () => {
      const priv = isPrivacyRoute();
      const vote = parseVoteRoute();
      setShowPrivacy(priv);
      setVoteRoute(vote);
      if (priv || vote) window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  const openPrivacy = () => {
    window.location.hash = '#privacidade';
    setShowPrivacy(true);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const closeSpecialRoute = () => {
    const path = window.location.pathname.replace(/\/+$/, '');
    if (path === '/privacidade' || path.startsWith('/votar/')) {
      window.history.replaceState(null, '', '/');
    } else if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setShowPrivacy(false);
    setVoteRoute(null);
  };

  if (voteRoute) {
    return (
      <PublicMvpVotePage
        peladaId={voteRoute.peladaId}
        roundId={voteRoute.roundId}
        onExit={closeSpecialRoute}
      />
    );
  }

  if (showPrivacy) {
    return <PrivacyPolicyPage onBack={closeSpecialRoute} />;
  }

  if (loadingAuth) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3">
        <img
          src="/assets/aistudio/Gemini_Generated_Image_276e158d45ce44c4_55e51609.jpeg"
          alt="Pelada Manager"
          className="w-16 h-16 rounded-2xl object-cover shadow-md animate-pulse"
        />
        <p className="text-sm font-semibold text-slate-600">Carregando Pelada Manager...</p>
      </div>
    );
  }

  if (!user) return <AuthScreen onOpenPrivacy={openPrivacy} />;
  if (!currentPelada) return <GroupsHub onOpenPrivacy={openPrivacy} />;
  return <GroupWorkspace />;
};

export default function App() {
  return (
    <PeladaProvider>
      <AppRouter />
      <ToastStack />
      <ConfirmDialog />
      <OfflineBanner />
    </PeladaProvider>
  );
}
