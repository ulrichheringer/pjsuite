import { useState } from "react";
import { Link, createFileRoute, redirect } from "@tanstack/react-router";
import {
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  FileSignature,
  FileText,
  Folder,
  GripVertical,
  History,
  House,
  Image,
  Layers,
  Link2,
  MessageSquare,
  Plus,
  Send,
  Users,
  Wallet,
} from "lucide-react";
import { getProfile } from "@/api";
import { Badge, Button, Journey, Logo, type JourneyStep } from "@/ui";
import "@/landing.css";

export const Route = createFileRoute("/")({
  beforeLoad: async () => {
    if ((await getProfile()).kind === "ok") throw redirect({ to: "/inicio" });
  },
  component: Landing,
});

const flowLabels = ["Montagem", "Contrato", "Assinatura", "Execução", "Entrega"];

const journeyAt = (at: number): JourneyStep[] =>
  flowLabels.map((label, i) => ({
    label,
    state: i < at ? "done" : i === at ? "current" : "upcoming",
  }));

const flow = [
  { icon: Layers, title: "Monte do seu jeito", text: "Etapas, prazos, tarefas e pagamento." },
  { icon: FileText, title: "Contrato versionado", text: "Cada mudança vira uma nova versão." },
  { icon: Send, title: "Assinatura por link", text: "O cliente assina sem criar conta." },
  { icon: CheckCircle2, title: "Execução visível", text: "O cliente acompanha o andamento." },
  { icon: Image, title: "Entrega aprovada", text: "Ajustes e aprovação no mesmo lugar." },
];

const areas = ["Fotografia", "Design", "Vídeo", "Ilustração", "Arquitetura", "Produção", "Motion"];

function Landing() {
  return (
    <div className="product landing">
      <header className="landing-header">
        <Link to="/" aria-label="PJ Suite">
          <Logo />
        </Link>
        <nav aria-label="Seções">
          <a href="#fluxo">Como funciona</a>
          <a href="#recursos">Recursos</a>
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
            <span className="landing-kicker">
              <span className="landing-kicker-dot" />
              Para profissionais criativos PJ
            </span>
            <h1>
              Do combinado à entrega, <em>sem ruído.</em>
            </h1>
            <p>Proposta, contrato, assinatura e entregas em um link só para o seu cliente.</p>
            <div className="landing-cta">
              <Button asChild size="lg">
                <Link to="/cadastro">
                  Criar minha conta
                  <ArrowRight />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <a href="#fluxo">Ver como funciona</a>
              </Button>
            </div>
          </div>
          <HeroStage />
        </section>

        <section className="landing-areas" aria-label="Áreas atendidas">
          <div className="marquee">
            {[...areas, ...areas].map((area, i) => (
              <span key={i} aria-hidden={i >= areas.length}>
                {area}
              </span>
            ))}
          </div>
        </section>

        <FlowSection />

        <section className="landing-section" id="recursos">
          <div className="landing-section-head">
            <span className="eyebrow">RECURSOS</span>
            <h2>O essencial, bem feito.</h2>
          </div>
          <div className="bento">
            <article className="bento-tile bento-wide">
              <header>
                <Wallet size={18} />
                <h3>Pagamento claro</h3>
              </header>
              <PaymentVisual />
            </article>
            <article className="bento-tile">
              <header>
                <Eye size={18} />
                <h3>Você escolhe o que o cliente vê</h3>
              </header>
              <VisibilityVisual />
            </article>
            <article className="bento-tile">
              <header>
                <Bell size={18} />
                <h3>Avisos na hora</h3>
              </header>
              <NoticesVisual />
            </article>
            <article className="bento-tile bento-ink">
              <header>
                <History size={18} />
                <h3>Tudo registrado</h3>
              </header>
              <p className="bento-quote">Cada decisão, com data e autoria.</p>
              <ol className="bento-timeline">
                <li>Versão 2 publicada</li>
                <li>Cliente visualizou</li>
                <li>Contrato assinado</li>
                <li>Entrega aprovada</li>
              </ol>
            </article>
          </div>
        </section>

        <section className="landing-numbers" aria-label="Em números">
          <div>
            <strong>1</strong>
            <span>link para o cliente</span>
          </div>
          <div>
            <strong>0</strong>
            <span>apps para instalar</span>
          </div>
          <div>
            <strong>100%</strong>
            <span>das decisões registradas</span>
          </div>
        </section>

        <section className="landing-closing">
          <h2>
            Mais tempo para o seu <em>melhor trabalho.</em>
          </h2>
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
        <span>O trabalho criativo, bem cuidado.</span>
        <Link to="/entrar">Entrar</Link>
      </footer>
    </div>
  );
}

function HeroStage() {
  return (
    <div className="hero-stage" aria-hidden="true">
      <div className="app-window">
        <div className="app-window-bar">
          <i />
          <i />
          <i />
          <span>Projetos / Casamento Clara e Miguel</span>
        </div>
        <div className="app-window-body">
          <aside className="app-mini-nav">
            <Logo />
            {[House, Folder, Users, Bell].map((Icon, i) => (
              <span key={i} data-active={i === 1}>
                <Icon size={14} />
                <i />
              </span>
            ))}
          </aside>
          <div className="app-mini-main">
            <div className="app-mini-head">
              <span className="project-icon">
                <Folder size={14} />
              </span>
              <div>
                <strong>Casamento Clara e Miguel</strong>
                <small>Clara Mendes · Fotografia</small>
              </div>
            </div>
            <Journey label="Etapa do projeto" steps={journeyAt(3)} />
            <div className="app-mini-progress">
              <span>5 de 7 tarefas</span>
              <b>71%</b>
              <i>
                <i />
              </i>
            </div>
            <ul className="app-mini-tasks">
              {[
                ["Reunião de briefing", true],
                ["Cobertura do evento", true],
                ["Curadoria das fotos", true],
                ["Tratamento de cor", false],
              ].map(([task, done]) => (
                <li key={String(task)} data-done={done}>
                  <span>{done && <Check size={10} />}</span>
                  {task}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      <div className="phone">
        <div className="phone-notch" />
        <small className="phone-brand">Estúdio Duarte</small>
        <strong>Casamento Clara e Miguel</strong>
        <div className="phone-price">
          <small>Investimento</small>
          <b>R$ 12.500</b>
        </div>
        <div className="phone-split">
          <span style={{ flex: 3 }} />
          <span style={{ flex: 7 }} />
        </div>
        <span className="phone-button">
          <FileSignature size={13} /> Assinar contrato
        </span>
        <span className="phone-button ghost">
          <MessageSquare size={13} /> Pedir alteração
        </span>
      </div>
      <div className="float-chip chip-signed">
        <span>
          <Check size={14} />
        </span>
        <div>
          <strong>Contrato assinado</strong>
          <small>Clara Mendes · agora</small>
        </div>
      </div>
      <div className="float-chip chip-paid">
        <span>
          <Wallet size={14} />
        </span>
        <div>
          <strong>Entrada · R$ 3.750</strong>
          <small>30% na assinatura</small>
        </div>
      </div>
    </div>
  );
}

function FlowSection() {
  const [at, setAt] = useState(0);
  const Visual = [BuildVisual, ContractVisual, SignVisual, ExecutionVisual, DeliveryVisual][at]!;
  return (
    <section className="landing-section flow" id="fluxo">
      <div className="landing-section-head">
        <span className="eyebrow">COMO FUNCIONA</span>
        <h2>Um fluxo. Cinco passos.</h2>
      </div>
      <div className="flow-tabs" role="tablist" aria-label="Passos">
        {flow.map(({ icon: Icon, title }, i) => (
          <button
            key={title}
            type="button"
            role="tab"
            id={`flow-tab-${i}`}
            aria-selected={at === i}
            aria-controls="flow-panel"
            data-state={i < at ? "done" : i === at ? "current" : "upcoming"}
            onClick={() => setAt(i)}
          >
            <span>{i < at ? <Check size={14} /> : <Icon size={14} />}</span>
            {flowLabels[i]}
          </button>
        ))}
      </div>
      <div
        className="flow-panel"
        role="tabpanel"
        id="flow-panel"
        aria-labelledby={`flow-tab-${at}`}
      >
        <div className="flow-copy">
          <span className="flow-step">
            {String(at + 1).padStart(2, "0")} / {String(flow.length).padStart(2, "0")}
          </span>
          <h3>{flow[at]!.title}</h3>
          <p>{flow[at]!.text}</p>
          {at < flow.length - 1 && (
            <Button variant="outline" onClick={() => setAt(at + 1)}>
              Próximo: {flowLabels[at + 1]}
              <ArrowRight />
            </Button>
          )}
        </div>
        <div className="flow-visual" key={at} aria-hidden="true">
          <Visual />
        </div>
      </div>
    </section>
  );
}

function BuildVisual() {
  return (
    <div className="mini-card">
      {["Descoberta e alinhamento", "Cobertura do evento", "Tratamento e curadoria"].map(
        (stage, i) => (
          <div className="mini-stage" key={stage}>
            <GripVertical size={14} />
            <span className="phase-number">{String(i + 1).padStart(2, "0")}</span>
            <div>
              <strong>{stage}</strong>
              <small>{["Até 05 out", "12 out · 14h às 22h", "Até 20 dias após"][i]}</small>
            </div>
          </div>
        ),
      )}
      <div className="mini-add">
        <Plus size={14} /> Adicionar etapa
      </div>
    </div>
  );
}

function ContractVisual() {
  return (
    <div className="mini-versions">
      <div className="mini-card mini-version back">
        <small>Versão 1</small>
        <strong>Preservada</strong>
      </div>
      <div className="mini-card mini-version">
        <div className="mini-version-head">
          <span className="eyebrow">CONTRATO · VERSÃO 2</span>
          <Badge>Enviado</Badge>
        </div>
        <strong>Casamento Clara e Miguel</strong>
        <p>Inclui ensaio pré-wedding a pedido da cliente.</p>
        <code>49dfd383 43ff9068 39d60355</code>
      </div>
    </div>
  );
}

function SignVisual() {
  return (
    <div className="mini-card mini-sign">
      <span className="eyebrow">VERSÃO 2</span>
      <strong>Está tudo como combinado?</strong>
      <div className="mini-input">Clara Mendes</div>
      <div className="mini-input">clara@exemplo.com</div>
      <span className="mini-button">
        <FileSignature size={14} /> Assinar contrato
      </span>
      <small>
        <Check size={12} /> Sem cadastro, sem senha.
      </small>
    </div>
  );
}

function ExecutionVisual() {
  return (
    <div className="mini-card">
      <div className="app-mini-progress">
        <span>3 de 4 etapas</span>
        <b>75%</b>
        <i>
          <i style={{ width: "75%" }} />
        </i>
      </div>
      <ul className="app-mini-tasks">
        {[
          ["Descoberta e alinhamento", "Concluído"],
          ["Cobertura do evento", "Concluído"],
          ["Tratamento e curadoria", "Concluído"],
          ["Entrega final", "Em execução"],
        ].map(([stage, status]) => (
          <li key={stage} data-done={status === "Concluído"}>
            <span>{status === "Concluído" && <Check size={10} />}</span>
            {stage}
            <Badge>{status}</Badge>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DeliveryVisual() {
  return (
    <div className="mini-card mini-delivery">
      <span className="eyebrow">ENTREGA 1</span>
      <strong>Galeria final</strong>
      {["galeria-final.zip · 1,8 GB", "selecao-album.pdf · 12 MB"].map((file) => (
        <div className="mini-file" key={file}>
          <FileText size={14} /> {file}
        </div>
      ))}
      <div className="mini-actions">
        <span className="mini-button">
          <Check size={14} /> Aprovar
        </span>
        <span className="mini-button ghost">Pedir ajuste</span>
      </div>
    </div>
  );
}

function PaymentVisual() {
  return (
    <div className="pay-visual">
      <div className="pay-total">
        <small>Investimento</small>
        <strong>R$ 12.500,00</strong>
      </div>
      <div className="pay-bar">
        <span style={{ flex: 30 }}>30%</span>
        <span style={{ flex: 40 }}>40%</span>
        <span style={{ flex: 30 }}>30%</span>
      </div>
      <dl className="pay-rows">
        <div>
          <dt>Entrada</dt>
          <dd>R$ 3.750</dd>
        </div>
        <div>
          <dt>Parcela</dt>
          <dd>R$ 5.000</dd>
        </div>
        <div>
          <dt>Saldo</dt>
          <dd>R$ 3.750</dd>
        </div>
      </dl>
    </div>
  );
}

function VisibilityVisual() {
  return (
    <ul className="vis-visual">
      {[
        ["Escopo", true],
        ["Etapas e prazos", true],
        ["Notas internas", false],
      ].map(([name, on]) => (
        <li key={String(name)} data-on={on}>
          {on ? <Eye size={14} /> : <EyeOff size={14} />}
          {name}
          <i />
        </li>
      ))}
    </ul>
  );
}

function NoticesVisual() {
  return (
    <ul className="notice-visual">
      <li>
        <Link2 size={14} />
        <span>
          <strong>Cliente abriu o link</strong>
          <small>há 2 min</small>
        </span>
      </li>
      <li>
        <FileSignature size={14} />
        <span>
          <strong>Contrato assinado</strong>
          <small>agora</small>
        </span>
      </li>
    </ul>
  );
}
