import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, Mail, PlayCircle } from 'lucide-react';
import { usePelada } from '../../context/PeladaContext';
import { PWAInstallButton } from '../ui/Primitives';

const HERO_BANNER = '/src/assets/images/hero_court_banner_1797362932024.jpg';

interface AuthScreenProps {
  onOpenPrivacy?: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onOpenPrivacy }) => {
  const { enterDemoMode, loginWithEmail, registerWithEmail } = usePelada();
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [imgError, setImgError] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (isRegister) {
        await registerWithEmail(email, password);
      } else {
        await loginWithEmail(email, password);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/email-already-in-use') {
        setError('Este e-mail já possui conta. Alterne para Entrar.');
      } else if (code === 'auth/weak-password') {
        setError('A senha precisa ter pelo menos 6 caracteres.');
      } else if (code === 'auth/invalid-email') {
        setError('Informe um endereço de e-mail válido.');
      } else {
        setError('E-mail ou senha incorretos. Verifique e tente novamente.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Clean 3-zone top bar */}
      <header className="w-full max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <img
            src="/assets/aistudio/Gemini_Generated_Image_276e158d45ce44c4_55e51609.jpeg"
            alt="Pelada Manager"
            className="w-9 h-9 rounded-xl object-cover border border-slate-200/80 shadow-xs"
          />
          <span className="font-display text-lg font-bold tracking-tight text-slate-900">
            Pelada Manager
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <span className="whitespace-nowrap shrink-0">Sorteio Equilibrado</span>
          <span className="whitespace-nowrap shrink-0">Placar em Quadra</span>
          <span className="whitespace-nowrap shrink-0">Controle de Caixa</span>
          <span className="whitespace-nowrap shrink-0">Bot WhatsApp</span>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton compact />
        </div>
      </header>

      {/* Main split grid — stretches evenly on desktop, stacks gracefully on mobile */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-5 sm:px-8 py-4 sm:py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Visual Hero Column */}
        <section className="lg:col-span-7 relative rounded-3xl overflow-hidden bg-slate-900 min-h-[280px] sm:min-h-[380px] lg:min-h-[580px] flex flex-col justify-end">
          {!imgError ? (
            <img
              src={HERO_BANNER}
              alt="Quadra de vôlei iluminada ao entardecer"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-blue-900 via-blue-800 to-slate-900" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/15" />

          <div className="relative z-10 p-6 sm:p-10 max-w-xl">
            <p className="text-xs font-semibold text-amber-300 tracking-wide mb-2">
              Vôlei · Futebol · Clube de Quadra
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-[1.08] [text-wrap:balance]">
              Organize sua pelada com nível de liga profissional.
            </h1>
            <p className="text-sm sm:text-base text-slate-200 mt-4 leading-relaxed max-w-lg">
              Confirme presenças com um toque, equilibre times automaticamente por nível, líbero e gênero, controle mensalidades e envie listas no WhatsApp.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={enterDemoMode}
                className="min-h-[48px] px-5 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-sm inline-flex items-center gap-2.5 shadow-lg transition-colors whitespace-nowrap"
              >
                <PlayCircle size={18} className="text-blue-700" />
                <span>Explorar Modo Demo (Vôlei)</span>
              </button>
              <span className="text-xs text-slate-300">
                Testa tudo sem alterar seu Firebase real
              </span>
            </div>
          </div>
        </section>

        {/* Auth Form Column */}
        <section className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-9 flex flex-col justify-between">
          <div>
            <div className="mb-6">
              <h2 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
                {isRegister ? 'Criar conta' : 'Acessar minha conta'}
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                {isRegister
                  ? 'Sincronize seus grupos e jogadores na nuvem.'
                  : 'Entre com seu login do Pelada Manager para carregar seus grupos reais.'}
              </p>
            </div>

            <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl mb-6">
              <button
                type="button"
                onClick={() => {
                  setIsRegister(false);
                  setError('');
                }}
                className={`min-h-[42px] rounded-lg text-sm font-semibold transition-colors ${
                  !isRegister
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsRegister(true);
                  setError('');
                }}
                className={`min-h-[42px] rounded-lg text-sm font-semibold transition-colors ${
                  isRegister
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Criar conta
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  E-mail
                </label>
                <div className="relative">
                  <Mail
                    size={18}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="seu@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full min-h-[48px] pl-11 pr-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Senha
                </label>
                <div className="relative">
                  <Lock
                    size={18}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={isRegister ? 'new-password' : 'current-password'}
                    placeholder="Mínimo 6 caracteres"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full min-h-[48px] pl-11 pr-12 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? 'Ocultar senha' : 'Mostrar senha'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-700"
                  >
                    {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {error && (
                <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-3.5 py-2.5">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <span>
                  {submitting
                    ? 'Conectando...'
                    : isRegister
                    ? 'Criar minha conta'
                    : 'Entrar no Pelada Manager'}
                </span>
                <ArrowRight size={17} />
              </button>
            </form>
          </div>

          <div className="mt-8 pt-5 border-t border-slate-100 flex flex-col gap-3">
            <button
              type="button"
              onClick={enterDemoMode}
              className="w-full min-h-[46px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <PlayCircle size={17} className="text-blue-700" />
              <span>Testar agora no Modo Demonstração</span>
            </button>
            <div className="text-xs text-slate-500 text-center space-y-1.5">
              <p>
                Compatível com seus grupos atuais do Firebase e pronto para virar app Android.
              </p>
              {onOpenPrivacy && (
                <button
                  type="button"
                  onClick={onOpenPrivacy}
                  className="text-slate-600 hover:text-blue-700 font-semibold underline underline-offset-2 transition-colors py-1"
                >
                  Política de Privacidade
                </button>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
