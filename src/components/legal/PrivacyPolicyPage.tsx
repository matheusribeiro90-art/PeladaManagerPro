import React from 'react';
import { ArrowLeft, Mail, ShieldCheck, Trash2 } from 'lucide-react';

interface PrivacyPolicyPageProps {
  onBack: () => void;
}

const CONTACT_EMAIL = 'matheus.ribeiro90@gmail.com';
const LAST_UPDATED = '15 de dezembro de 2026';

export const PrivacyPolicyPage: React.FC<PrivacyPolicyPageProps> = ({ onBack }) => {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] px-3 -ml-3 rounded-xl text-slate-700 hover:text-slate-950 hover:bg-slate-100 inline-flex items-center gap-2 text-sm font-semibold transition-colors"
          >
            <ArrowLeft size={18} />
            <span>Voltar ao App</span>
          </button>

          <div className="flex items-center gap-2">
            <img
              src="/assets/aistudio/Gemini_Generated_Image_276e158d45ce44c4_55e51609.jpeg"
              alt="Pelada Manager"
              className="w-7 h-7 rounded-lg object-cover border border-slate-200"
            />
            <span className="font-display text-sm font-bold text-slate-900">
              Pelada Manager
            </span>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <article className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-10 space-y-8">
          <header className="pb-6 border-b border-slate-100">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700 mb-3">
              <ShieldCheck size={16} />
              <span>Transparência, LGPD e Google Play</span>
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
              Política de Privacidade
            </h1>
            <p className="text-sm text-slate-500 mt-2">
              Última atualização: {LAST_UPDATED}
            </p>
            <p className="text-sm sm:text-base text-slate-600 mt-4 leading-relaxed">
              Esta Política de Privacidade descreve como o aplicativo{' '}
              <strong className="text-slate-900">Pelada Manager</strong> coleta, utiliza, armazena
              e protege as informações dos usuários, em conformidade com a Lei Geral de Proteção
              de Dados (LGPD — Lei nº 13.709/2018) e as diretrizes da Google Play Store.
            </p>
          </header>

          <section className="space-y-3">
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
              1. Informações que coletamos
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Coletamos apenas os dados estritamente necessários para organizar grupos esportivos
              de vôlei e futebol:
            </p>
            <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-slate-600 leading-relaxed">
              <li>
                <strong className="text-slate-800">Dados de autenticação:</strong> endereço de
                e-mail e identificador de conta gerenciados pelo Google Firebase Authentication,
                usados para permitir login seguro e sincronização dos seus grupos entre dispositivos.
              </li>
              <li>
                <strong className="text-slate-800">Dados dos grupos e jogadores:</strong> nomes ou
                apelidos cadastrados pelo organizador, esporte, horário, local da quadra,
                confirmação de presença, atributos esportivos para balanceamento de times, histórico
                de partidas, placares e controle interno de mensalidades/caixa.
              </li>
              <li>
                <strong className="text-slate-800">Armazenamento local (offline):</strong>{' '}
                preferências de interface e cache do modo aplicativo (PWA) salvos apenas no seu
                próprio navegador ou aparelho para carregamento rápido e uso em quadra.
              </li>
            </ul>
            <p className="text-sm text-slate-500 leading-relaxed">
              O Pelada Manager <strong className="text-slate-700">não coleta</strong> localização
              GPS em segundo plano, agenda de contatos do celular, fotos pessoais da galeria nem
              dados bancários ou de cartão de crédito.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
              2. Como utilizamos os dados
            </h2>
            <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-slate-600 leading-relaxed">
              <li>Autenticar sua conta e manter seus grupos sincronizados na nuvem.</li>
              <li>Realizar sorteios equilibrados de times, marcar placares e gerar rankings.</li>
              <li>Controlar listas de presença e registros manuais de caixa do grupo.</li>
              <li>
                Enviar avisos ou listas formatadas para grupos de WhatsApp apenas quando solicitado
                explicitamente pelo administrador na aba de integração do Bot.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
              3. Armazenamento, segurança e compartilhamento
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Os dados sincronizados são armazenados na infraestrutura em nuvem do{' '}
              <strong className="text-slate-800">Google Firebase (Cloud Firestore)</strong> com
              criptografia em trânsito via HTTPS/TLS.
            </p>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              <strong className="text-slate-800">
                Não vendemos, alugamos ou compartilhamos dados pessoais com anunciantes ou
                terceiros.
              </strong>{' '}
              As informações são compartilhadas apenas com os provedores técnicos indispensáveis ao
              funcionamento do serviço (Google Firebase para banco de dados/autenticação e, quando
              ativado pelo administrador, o servidor de envio de mensagens para o grupo de WhatsApp
              configurado).
            </p>
          </section>

          <section
            id="exclusao-dados"
            className="space-y-3 rounded-2xl bg-slate-50 border border-slate-200/80 p-5"
          >
            <div className="flex items-center gap-2 text-slate-900">
              <Trash2 size={18} className="text-blue-700 shrink-0" />
              <h2 className="font-display text-lg sm:text-xl font-bold">
                4. Retenção e Exclusão de Conta e Dados
              </h2>
            </div>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Mantemos seus dados enquanto sua conta estiver ativa. Você tem controle total para
              excluir informações a qualquer momento:
            </p>
            <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-slate-600 leading-relaxed">
              <li>
                <strong className="text-slate-800">Exclusão de grupos e jogadores:</strong> o
                administrador pode excluir jogadores, registros financeiros ou grupos inteiros
                diretamente dentro do aplicativo.
              </li>
              <li>
                <strong className="text-slate-800">Exclusão completa da conta:</strong> para
                solicitar a exclusão definitiva da sua conta de login e de todos os dados associados
                no banco de dados, envie um e-mail para{' '}
                <a
                  href={`mailto:${CONTACT_EMAIL}?subject=Solicita%C3%A7%C3%A3o%20de%20Exclus%C3%A3o%20de%20Conta%20-%20Pelada%20Manager`}
                  className="font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-900"
                >
                  {CONTACT_EMAIL}
                </a>{' '}
                usando o mesmo e-mail cadastrado no app, informando no assunto{' '}
                <em>"Exclusão de Conta — Pelada Manager"</em>. A remoção permanente é concluída em
                até <strong>15 dias corridos</strong>.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
              5. Seus direitos (LGPD)
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Como titular dos dados, você pode solicitar a qualquer momento a confirmação da
              existência de tratamento, acesso, correção de dados incompletos ou desatualizados,
              portabilidade ou eliminação definitiva das informações vinculadas à sua conta.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
              6. Público-alvo e menores de idade
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              O Pelada Manager é destinado à gestão de grupos esportivos amadores por usuários com
              13 anos ou mais. Não coletamos intencionalmente dados pessoais de crianças menores de
              13 anos. Caso identifique algum cadastro indevido, entre em contato para remoção
              imediata.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
              7. Atualizações desta política
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Esta Política de Privacidade pode ser atualizada periodicamente para refletir
              melhorias no aplicativo ou exigências legais. A data da última revisão estará sempre
              visível no topo desta página.
            </p>
          </section>

          <footer className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Dúvidas ou solicitações de privacidade?
              </h3>
              <p className="text-sm text-slate-500 mt-0.5">
                Responsável pelo aplicativo Pelada Manager
              </p>
            </div>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="min-h-[44px] px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Mail size={16} />
              <span>{CONTACT_EMAIL}</span>
            </a>
          </footer>
        </article>
      </main>
    </div>
  );
};
