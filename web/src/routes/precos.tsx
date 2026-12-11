import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, CreditCard, ShieldCheck } from "lucide-react";
import { getPublicPlans, type Billing, type Plan } from "@/api";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { BillingToggle, PricingCards } from "@/pricing";
import { SiteLayout } from "@/site";
import { Button, Loading } from "@/ui";

export const Route = createFileRoute("/precos")({ component: Pricing });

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

const trust = [
  { icon: CalendarDays, text: "14 dias do Pro completo" },
  { icon: CreditCard, text: "Sem cartão para começar" },
  { icon: ShieldCheck, text: "Nada é apagado no fim do teste" },
];

function Pricing() {
  const [billing, setBilling] = useState<Billing>("month");
  const [data, setData] = useState<{ trialDays: number; plans: Plan[] }>();

  useEffect(() => {
    getPublicPlans().then((outcome) => outcome.kind === "ok" && setData(outcome.value));
  }, []);

  return (
    <SiteLayout>
      <section className="pricing-hero">
        <span className="landing-kicker">
          <span className="landing-kicker-dot" />
          Preços
        </span>
        <h1>
          Comece grátis. <em>Cresça no seu ritmo.</em>
        </h1>
        <p>Dois planos, sem letras miúdas. Teste o Pro completo antes de decidir.</p>
        <ul className="pricing-trust">
          {trust.map(({ icon: Icon, text }) => (
            <li key={text}>
              <Icon size={16} />
              {text}
            </li>
          ))}
        </ul>
        <BillingToggle value={billing} onChange={setBilling} />
      </section>

      <section className="pricing-section" aria-label="Planos">
        {!data ? (
          <Loading />
        ) : (
          <PricingCards
            plans={data.plans}
            billing={billing}
            trialDays={data.trialDays}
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
        )}
      </section>

      <section className="landing-section pricing-faq">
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

      <section className="landing-closing">
        <h2>
          Seu próximo projeto, <em>bem combinado.</em>
        </h2>
        <Button asChild size="lg" variant="secondary">
          <Link to="/cadastro">
            Criar conta grátis
            <ArrowRight />
          </Link>
        </Button>
      </section>
    </SiteLayout>
  );
}
