import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { billingLabels, type Billing, type Plan } from "@/api";
import { bytes, money, perMonth } from "@/format";

const taglines: Record<string, string> = {
  solo: "Para quem está começando a organizar os projetos.",
  pro: "Para quem vive de projetos e quer a própria marca.",
};

export const planFeatures = (plan: Plan) => [
  plan.maxProjects ? `Até ${plan.maxProjects} projetos ativos` : "Projetos ativos ilimitados",
  `${bytes(plan.storageMb * (1 << 20))} para arquivos e entregas`,
  "Contratos versionados e assinatura por link",
  "Execução e entregas com aprovação do cliente",
  plan.branding ? "Portal do cliente com selo PJ Suite" : "Portal do cliente só com a sua marca",
];

export const priceOf = (plan: Plan, billing: Billing) =>
  billing === "month" ? plan.monthlyCents : plan.yearlyCents;

export const brl = (cents: number) => money.format(cents / 100);

export function BillingToggle({
  value,
  onChange,
}: {
  value: Billing;
  onChange: (b: Billing) => void;
}) {
  return (
    <div className="billing-toggle" role="radiogroup" aria-label="Ciclo de cobrança">
      {(["month", "year"] as const).map((b) => (
        <button
          key={b}
          type="button"
          role="radio"
          aria-checked={value === b}
          data-active={value === b}
          onClick={() => onChange(b)}
        >
          {billingLabels[b]}
        </button>
      ))}
    </div>
  );
}

export function PricingCards({
  plans,
  billing,
  trialDays,
  action,
}: {
  plans: Plan[];
  billing: Billing;
  trialDays: number;
  action: (plan: Plan) => ReactNode;
}) {
  return (
    <div className="pricing-cards">
      {plans.map((plan) => {
        const featured = plan.code === "pro";
        return (
          <article key={plan.code} className="pricing-card" data-featured={featured}>
            <header>
              <h3>{plan.name}</h3>
              {featured && <span className="pricing-pill">{trialDays} dias grátis</span>}
            </header>
            <p className="pricing-tagline">{taglines[plan.code]}</p>
            <p className="pricing-price">
              <strong>{brl(priceOf(plan, billing))}</strong>
              <span>/{billing === "month" ? "mês" : "ano"}</span>
            </p>
            <small className="pricing-note">
              {billing === "year"
                ? `Equivale a ${brl(perMonth(plan.yearlyCents))} por mês`
                : "Cobrança mensal, sem fidelidade"}
            </small>
            {action(plan)}
            <ul>
              {planFeatures(plan).map((f) => (
                <li key={f}>
                  <Check size={15} />
                  {f}
                </li>
              ))}
            </ul>
          </article>
        );
      })}
    </div>
  );
}
