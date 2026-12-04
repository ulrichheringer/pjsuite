import { Link, createFileRoute, redirect } from "@tanstack/react-router";
import {
  ArrowRight,
  Bell,
  Check,
  Eye,
  FileSignature,
  History,
  Layers,
  Link2,
  Send,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { getProfile } from "@/api";
import { Button, Logo } from "@/ui";

export const Route = createFileRoute("/")({
  beforeLoad: async () => {
    if ((await getProfile()).kind === "ok") throw redirect({ to: "/inicio" });
  },
  component: Landing,
});

const steps = [
  {
    icon: Layers,
    title: "Monte o projeto",
    text: "Escopo, etapas, prazos e plano de pagamento no formato que o seu trabalho pede.",
  },
  {
    icon: Eye,
    title: "Escolha o que o cliente vê",
    text: "Tarefas e notas internas ficam com você. O cliente vê só o que faz sentido.",
  },
  {
    icon: Send,
    title: "Envie um link",
    text: "O cliente revisa, pede alterações ou assina. Sem criar conta, sem baixar nada.",
  },
  {
    icon: Check,
    title: "Execute e entregue",
    text: "Publique entregas, receba ajustes e a aprovação final no mesmo lugar.",
  },
];

const features = [
  {
    icon: FileSignature,
    title: "Contrato que não muda sozinho",
    text: "Cada versão assinada fica preservada. Mudou algo? Nasce uma nova versão, com registro.",
  },
  {
    icon: Link2,
    title: "Portal do cliente por link",
    text: "Uma página limpa com o projeto, o investimento e as decisões que precisam dele.",
  },
  {
    icon: Layers,
    title: "Etapas do seu jeito",
    text: "Data limite, período, duração relativa ou marco. Tarefas e entregáveis por etapa.",
  },
  {
    icon: Wallet,
    title: "Pagamento combinado",
    text: "Entrada, parcelas e saldo com valores calculados. Tudo claro antes do sim.",
  },
  {
    icon: ShieldCheck,
    title: "Visibilidade por bloco",
    text: "Ligue e desligue partes do projeto e confira a prévia exatamente como o cliente verá.",
  },
  {
    icon: History,
    title: "Histórico e avisos",
    text: "Visualizou, pediu ajuste, assinou, aprovou. Você fica sabendo, com data e autoria.",
  },
];

const areas = ["Fotografia", "Design", "Produção", "Vídeo", "Ilustração", "Arquitetura"];

function Landing() {
  return (
    <div className="product landing">
      <header className="landing-header">
        <Link to="/" aria-label="PJ Suite">
          <Logo />
        </Link>
        <nav aria-label="Seções">
          <a href="#como-funciona">Como funciona</a>
          <a href="#recursos">Recursos</a>
          <a href="#para-quem">Para quem</a>
        </nav>
        <div className="landing-header-actions">
          <Button asChild variant="ghost">
            <Link to="/entrar">Entrar</Link>
          </Button>
          <Button asChild>
            <Link to="/cadastro">Criar conta</Link>
          </Button>
        </div>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <span className="eyebrow">DO ACORDO À ENTREGA</span>
            <h1>
              Projetos bem combinados. <em>Clientes bem cuidados.</em>
            </h1>
            <p>
              O PJ Suite reúne escopo, contrato, assinatura e entregas em um link que o seu cliente
              abre sem criar conta. Menos mensagens soltas, mais tempo para criar.
            </p>
            <div className="landing-cta">
              <Button asChild size="lg">
                <Link to="/cadastro">
                  Começar agora
                  <ArrowRight />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link to="/entrar">Já tenho conta</Link>
              </Button>
            </div>
            <ul className="landing-proof">
              <li>
                <Check size={16} /> Contrato versionado
              </li>
              <li>
                <Check size={16} /> Assinatura por link
              </li>
              <li>
                <Check size={16} /> Entregas com aprovação
              </li>
            </ul>
          </div>
          <HeroMock />
        </section>

        <section className="landing-section" id="como-funciona">
          <div className="landing-section-head">
            <span className="eyebrow">COMO FUNCIONA</span>
            <h2>Do primeiro combinado à entrega final.</h2>
            <p>Um fluxo só, que acompanha o projeto inteiro e deixa cada decisão registrada.</p>
          </div>
          <ol className="landing-steps">
            {steps.map(({ icon: Icon, title, text }, i) => (
              <li key={title}>
                <span className="landing-step-number">{String(i + 1).padStart(2, "0")}</span>
                <Icon size={22} />
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="landing-section" id="recursos">
          <div className="landing-section-head">
            <span className="eyebrow">RECURSOS</span>
            <h2>O essencial, bem feito.</h2>
            <p>Sem dashboards que ninguém abre. Só o que mantém o trabalho e a relação em ordem.</p>
          </div>
          <div className="landing-features">
            {features.map(({ icon: Icon, title, text }) => (
              <article key={title}>
                <span className="project-icon">
                  <Icon size={20} />
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-section landing-audience" id="para-quem">
          <div className="landing-section-head">
            <span className="eyebrow">PARA QUEM</span>
            <h2>Feito para quem vive de projeto.</h2>
            <p>
              Profissionais e estúdios criativos que atendem como PJ e querem passar a mesma
              confiança no acordo que passam no trabalho.
            </p>
          </div>
          <ul className="landing-areas">
            {areas.map((area) => (
              <li key={area}>{area}</li>
            ))}
          </ul>
        </section>

        <section className="landing-closing">
          <span className="eyebrow">SEU ESPAÇO DE TRABALHO</span>
          <h2>
            Mais espaço para o seu <em>melhor trabalho.</em>
          </h2>
          <p>Crie sua conta e envie o primeiro projeto ainda hoje.</p>
          <Button asChild size="lg" variant="secondary">
            <Link to="/cadastro">
              Criar minha conta
              <ArrowRight />
            </Link>
          </Button>
        </section>
      </main>

      <footer className="landing-footer">
        <Logo />
        <span>PJ Suite · O trabalho criativo, bem cuidado.</span>
        <Link to="/entrar">Entrar</Link>
      </footer>
    </div>
  );
}

function HeroMock() {
  return (
    <div className="landing-mock" aria-hidden="true">
      <div className="mock-card">
        <div className="mock-head">
          <span className="eyebrow">ESTÚDIO DUARTE</span>
          <strong>Casamento Clara e Miguel</strong>
          <small>Preparado por Helena Duarte para Clara Mendes</small>
        </div>
        <ol className="mock-stages">
          {[
            ["Descoberta e alinhamento", "Até 05 out", true],
            ["Cobertura do evento", "12 out · 14h às 22h", true],
            ["Tratamento e curadoria", "Até 20 dias após", false],
            ["Entrega final", "Até 12 nov", false],
          ].map(([name, when, done]) => (
            <li key={String(name)} data-done={done}>
              <span>{done ? <Check size={12} /> : null}</span>
              <div>
                <strong>{name}</strong>
                <small>{when}</small>
              </div>
            </li>
          ))}
        </ol>
        <div className="mock-price">
          <small>Investimento</small>
          <strong>R$ 12.500,00</strong>
          <span>30% na assinatura · 70% antes da entrega</span>
        </div>
      </div>
      <div className="mock-chip mock-chip-signed">
        <FileSignature size={16} />
        <div>
          <strong>Contrato v1 assinado</strong>
          <small>por Clara Mendes</small>
        </div>
      </div>
      <div className="mock-chip mock-chip-notice">
        <Bell size={16} />
        <div>
          <strong>Entrega 1 aprovada</strong>
          <small>agora mesmo</small>
        </div>
      </div>
    </div>
  );
}
