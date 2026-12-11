import { useEffect, useState } from "react";
import { Link, createFileRoute, redirect } from "@tanstack/react-router";
import {
  ArrowRight,
  Bell,
  Check,
  Eye,
  EyeOff,
  FileSignature,
  Folder,
  History,
  House,
  Link2,
  MessageSquare,
  Users,
  Wallet,
} from "lucide-react";
import { getProfile, getPublicPlans, type Billing, type Plan } from "@/api";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button, Journey, Logo } from "@/ui";
import { FlowVisual, flow, flowLabels, journeyAt } from "@/flow";
import { BillingToggle, PricingCards } from "@/pricing";
import { SectionLink, SiteLayout } from "@/site";

export const Route = createFileRoute("/")({
  beforeLoad: async () => {
    if ((await getProfile()).kind === "ok") throw redirect({ to: "/inicio" });
  },
  component: Landing,
});

const areas = ["Fotografia", "Design", "Vídeo", "Ilustração", "Arquitetura", "Produção", "Motion"];

function Landing() {
  return (
    <SiteLayout>
      <section className="landing-hero">
        <div className="landing-hero-copy">
          <h1>
            Do combinado à entrega, <em>sem ruído.</em>
          </h1>
          <p>Proposta, contrato, assinatura e entregas em um link só para o seu cliente.</p>
          <div className="landing-cta">
            <Button asChild size="lg">
              <Link to="/cadastro">
                Testar 14 dias grátis
                <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <SectionLink to="fluxo">Ver como funciona</SectionLink>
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

      <PricingSection />
      <FaqSection />

      <section className="landing-closing">
        <h2>
          Mais tempo para o seu <em>melhor trabalho.</em>
        </h2>
        <Button asChild size="lg" variant="secondary">
          <Link to="/cadastro">
            Começar grátis
            <ArrowRight />
          </Link>
        </Button>
      </section>
    </SiteLayout>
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
          <FlowVisual at={at} />
        </div>
      </div>
    </section>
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

function PricingSection() {
  const [billing, setBilling] = useState<Billing>("month");
  const [data, setData] = useState<{ trialDays: number; plans: Plan[] }>();
  useEffect(() => {
    getPublicPlans().then((outcome) => outcome.kind === "ok" && setData(outcome.value));
  }, []);
  return (
    <section className="landing-section" id="precos">
      <div className="landing-section-head">
        <span className="eyebrow">PREÇOS</span>
        <h2>Comece grátis. Escolha depois.</h2>
        <p>{data?.trialDays ?? 14} dias do Pro completo, sem cartão.</p>
        <BillingToggle value={billing} onChange={setBilling} />
      </div>
      <PricingCards
        plans={data?.plans ?? []}
        billing={billing}
        trialDays={data?.trialDays ?? 14}
        action={(plan) => (
          <Button
            asChild
            size="lg"
            variant={plan.code === "pro" ? "secondary" : "default"}
            className="pricing-cta"
          >
            <Link to="/cadastro">
              Começar teste grátis
              <ArrowRight />
            </Link>
          </Button>
        )}
      />
    </section>
  );
}

const faq = [
  {
    q: "Como funciona o teste grátis?",
    a: "Ao criar a conta você usa o plano Pro completo por 14 dias. Não pedimos cartão e não existe cobrança automática no fim do teste.",
  },
  {
    q: "O que acontece quando o teste acaba?",
    a: "Sua conta fica só para consulta até você escolher um plano. Nada é apagado, e seus clientes continuam acessando os links e contratos assinados.",
  },
  {
    q: "Meus clientes precisam pagar ou criar conta?",
    a: "Não. O cliente acessa tudo por um link: revisa a proposta, assina, acompanha a execução e aprova as entregas.",
  },
  {
    q: "Como é feita a cobrança?",
    a: "Você escolhe o plano e a forma de pagamento (Pix, boleto ou cartão). Enviamos a cobrança por e-mail e o plano é ativado assim que o pagamento é confirmado.",
  },
  {
    q: "Posso mudar de plano depois?",
    a: "Pode. Você troca entre Solo e Pro, ou entre mensal e anual, quando quiser.",
  },
];

function FaqSection() {
  return (
    <section className="landing-section pricing-faq" id="duvidas">
      <div className="landing-section-head">
        <span className="eyebrow">DÚVIDAS</span>
        <h2>Perguntas frequentes</h2>
      </div>
      <Accordion type="single" collapsible>
        {faq.map(({ q, a }) => (
          <AccordionItem key={q} value={q}>
            <AccordionTrigger>{q}</AccordionTrigger>
            <AccordionContent>{a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
