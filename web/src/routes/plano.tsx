import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Check } from "lucide-react";
import {
  billingLabels,
  getPlan,
  redeemCoupon,
  requestPlan,
  type Billing,
  type Plan,
  type PlanState,
} from "@/api";
import { useShell } from "@/app-shell";
import { bytes, money, until } from "@/format";
import { AccessTag } from "@/plan-ui";
import { Banner, Button, Field, Loading, PageHeading } from "@/ui";

export const Route = createFileRoute("/plano")({ component: PlanPage });

const features = (plan: Plan) => [
  plan.maxProjects ? `Até ${plan.maxProjects} projetos ativos` : "Projetos ilimitados",
  `${bytes(plan.storageMb * (1 << 20))} para arquivos`,
  "Contratos, assinatura e entregas",
  plan.branding ? "Portal do cliente com selo PJ Suite" : "Portal do cliente só com a sua marca",
];

function Usage({ label, text, ratio }: { label: string; text: string; ratio?: number }) {
  return (
    <div className="usage">
      <span>{label}</span>
      <strong>{text}</strong>
      {ratio !== undefined && (
        <span className="usage-bar" aria-hidden="true">
          <i style={{ width: `${Math.min(1, ratio) * 100}%` }} />
        </span>
      )}
    </div>
  );
}

function PlanPage() {
  const navigate = useNavigate();
  const { refreshPlan } = useShell();
  const [state, setState] = useState<PlanState>();
  const [failed, setFailed] = useState(false);
  const [billing, setBilling] = useState<Billing>("month");
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string>();
  const [redeemed, setRedeemed] = useState(false);
  const [pending, setPending] = useState<string>();

  async function load() {
    const outcome = await getPlan();
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    if (outcome.kind !== "ok") return setFailed(true);
    setState(outcome.value);
  }

  useEffect(() => {
    load();
  }, []);

  if (!state) {
    return failed ? (
      <Banner title="Não foi possível carregar o seu plano." tone="danger">
        Tente novamente em instantes.
      </Banner>
    ) : (
      <Loading />
    );
  }

  const { access, usage, plans, request } = state;
  const limit = access.plan;

  async function choose(plan: Plan) {
    setPending(plan.code);
    const outcome = await requestPlan(plan.code, billing);
    setPending(undefined);
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    if (outcome.kind === "ok") load();
  }

  async function redeem(e: FormEvent) {
    e.preventDefault();
    setPending("coupon");
    const outcome = await redeemCoupon(code);
    setPending(undefined);
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    if (outcome.kind === "invalid") return setCodeError(outcome.errors.code);
    if (outcome.kind !== "ok") return setCodeError("Não foi possível aplicar o cupom.");
    setCodeError(undefined);
    setCode("");
    setRedeemed(true);
    refreshPlan();
    load();
  }

  return (
    <>
      <PageHeading title="Plano" />
      <section className="surface plan-current" aria-label="Plano atual">
        <div>
          <span className="plan-current-name">
            {access.plan?.name ?? "Sem plano ativo"}
            <AccessTag kind={access.kind} />
          </span>
          <small>
            {access.kind === "expired"
              ? "Seus projetos seguem disponíveis para consulta."
              : access.endsAt
                ? `Válido até ${until(access.endsAt)}`
                : "Sem data de término"}
          </small>
        </div>
        <Usage
          label="Projetos ativos"
          text={
            limit?.maxProjects ? `${usage.projects} de ${limit.maxProjects}` : `${usage.projects}`
          }
          ratio={limit?.maxProjects ? usage.projects / limit.maxProjects : undefined}
        />
        <Usage
          label="Arquivos"
          text={
            limit
              ? `${bytes(usage.storageBytes)} de ${bytes(limit.storageMb * (1 << 20))}`
              : bytes(usage.storageBytes)
          }
          ratio={limit ? usage.storageBytes / (limit.storageMb * (1 << 20)) : undefined}
        />
      </section>

      {redeemed && <Banner title="Cupom aplicado." tone="success" />}
      {request && (
        <Banner title="Pedido recebido.">
          Você pediu o plano {request.planName} {billingLabels[request.billing].toLowerCase()}.
          Vamos falar com você para combinar o pagamento.
        </Banner>
      )}

      <div className="plan-billing" role="radiogroup" aria-label="Cobrança">
        {(["month", "year"] as const).map((b) => (
          <button
            key={b}
            type="button"
            role="radio"
            aria-checked={billing === b}
            data-active={billing === b}
            onClick={() => setBilling(b)}
          >
            {billingLabels[b]}
            {b === "year" && <small>2 meses grátis</small>}
          </button>
        ))}
      </div>

      <div className="plan-grid">
        {plans.map((plan) => {
          const current = access.kind === "paid" && access.plan?.code === plan.code;
          const requested = request?.plan === plan.code && request.billing === billing;
          const price = billing === "month" ? plan.monthlyCents : plan.yearlyCents;
          return (
            <article
              key={plan.code}
              className="surface plan-card"
              data-featured={plan.code === "pro"}
            >
              <header>
                <h2>{plan.name}</h2>
                {plan.code === "pro" && <span className="status info">Mais completo</span>}
              </header>
              <p className="plan-price">
                <strong>{money.format(price / 100)}</strong>
                <span>/{billing === "month" ? "mês" : "ano"}</span>
              </p>
              <ul>
                {features(plan).map((f) => (
                  <li key={f}>
                    <Check size={15} />
                    {f}
                  </li>
                ))}
              </ul>
              <Button
                variant={plan.code === "pro" ? "default" : "outline"}
                disabled={current || requested || !!pending}
                onClick={() => choose(plan)}
              >
                {current ? "Seu plano" : requested ? "Pedido enviado" : `Quero o ${plan.name}`}
              </Button>
            </article>
          );
        })}
      </div>

      <form className="surface plan-coupon" onSubmit={redeem}>
        <Field
          label="Tem um cupom?"
          value={code}
          onChange={(v) => setCode(v.toUpperCase())}
          placeholder="CÓDIGO"
          error={codeError}
        />
        <Button type="submit" variant="outline" disabled={!code.trim() || !!pending}>
          Aplicar
        </Button>
      </form>
    </>
  );
}
