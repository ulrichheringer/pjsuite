import { useEffect, useState, type FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Check, Clock, Ticket } from "lucide-react";
import {
  billingLabels,
  getPlan,
  paymentLabels,
  redeemCoupon,
  type Billing,
  type PlanState,
} from "@/api";
import { useShell } from "@/app-shell";
import { bytes, dateTime, until } from "@/format";
import { AccessTag } from "@/plan-ui";
import { BillingToggle, PricingCards, brl, priceOf } from "@/pricing";
import { Banner, Button, Field, Loading, PageHeading } from "@/ui";

export const Route = createFileRoute("/plano")({ component: PlanPage });

const dayMs = 86_400_000;

function Meter({ label, text, ratio }: { label: string; text: string; ratio?: number }) {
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

function StatusHero({ state }: { state: PlanState }) {
  const { access, usage, trialDays } = state;
  const plan = access.plan;
  const left = access.endsAt
    ? Math.max(0, Math.ceil((new Date(access.endsAt).getTime() - Date.now()) / dayMs))
    : 0;
  const title =
    access.kind === "trial"
      ? `Teste grátis do ${plan?.name}`
      : access.kind === "expired"
        ? "Seu acesso venceu"
        : `Plano ${plan?.name}`;
  const detail =
    access.kind === "trial"
      ? left <= 1
        ? "Termina hoje. Nenhuma cobrança automática."
        : `Faltam ${left} dias, até ${until(access.endsAt!)}. Nenhuma cobrança automática.`
      : access.kind === "expired"
        ? "Seus projetos seguem disponíveis para consulta. Escolha um plano para voltar a editar."
        : access.endsAt
          ? `${access.billing ? billingLabels[access.billing] + " · " : ""}válido até ${until(access.endsAt)}`
          : "Sem data de término";
  return (
    <section className="plan-hero" data-kind={access.kind} aria-label="Seu plano">
      <div className="plan-hero-main">
        <div>
          <span className="plan-hero-title">
            {title}
            {access.kind !== "trial" && <AccessTag kind={access.kind} />}
          </span>
          <p>{detail}</p>
          {access.kind === "trial" && (
            <span
              className="trial-bar"
              role="progressbar"
              aria-label="Dias de teste restantes"
              aria-valuemin={0}
              aria-valuemax={trialDays}
              aria-valuenow={left}
            >
              <i style={{ width: `${(left / trialDays) * 100}%` }} />
            </span>
          )}
        </div>
      </div>
      <div className="plan-hero-usage">
        <Meter
          label="Projetos ativos"
          text={
            plan?.maxProjects ? `${usage.projects} de ${plan.maxProjects}` : `${usage.projects}`
          }
          ratio={plan?.maxProjects ? usage.projects / plan.maxProjects : undefined}
        />
        <Meter
          label="Arquivos"
          text={
            plan
              ? `${bytes(usage.storageBytes)} de ${bytes(plan.storageMb * (1 << 20))}`
              : bytes(usage.storageBytes)
          }
          ratio={plan ? usage.storageBytes / (plan.storageMb * (1 << 20)) : undefined}
        />
      </div>
    </section>
  );
}

function PendingOrder({ request }: { request: NonNullable<PlanState["request"]> }) {
  const steps = [
    { title: "Pedido recebido", text: dateTime(request.createdAt), done: true },
    {
      title: `Cobrança por ${paymentLabels[request.paymentMethod]}`,
      text: `Enviamos para ${request.billingEmail} em até 1 dia útil.`,
      done: false,
    },
    { title: "Plano ativado", text: "Assim que o pagamento for confirmado.", done: false },
  ];
  return (
    <section className="surface order-status" aria-label="Pedido em andamento">
      <header>
        <Clock size={18} />
        <div>
          <strong>
            Pedido do {request.planName} {billingLabels[request.billing].toLowerCase()}
          </strong>
          <small>Seu acesso atual continua normalmente enquanto isso.</small>
        </div>
      </header>
      <ol>
        {steps.map((s, i) => (
          <li key={s.title} data-done={s.done} data-current={!s.done && steps[i - 1]?.done}>
            <span>{s.done ? <Check size={12} /> : i + 1}</span>
            <div>
              <strong>{s.title}</strong>
              <small>{s.text}</small>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function PlanPage() {
  const navigate = useNavigate();
  const { refreshPlan } = useShell();
  const [state, setState] = useState<PlanState>();
  const [failed, setFailed] = useState(false);
  const [billing, setBilling] = useState<Billing>("month");
  const [couponOpen, setCouponOpen] = useState(false);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string>();
  const [redeemed, setRedeemed] = useState(false);
  const [pending, setPending] = useState(false);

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

  const { access, plans, request, trialDays } = state;

  async function redeem(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    const outcome = await redeemCoupon(code);
    setPending(false);
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    if (outcome.kind === "invalid") return setCodeError(outcome.errors.code);
    if (outcome.kind !== "ok") return setCodeError("Não foi possível aplicar o cupom.");
    setCodeError(undefined);
    setCode("");
    setCouponOpen(false);
    setRedeemed(true);
    refreshPlan();
    load();
  }

  return (
    <>
      <PageHeading
        eyebrow="CONTA"
        title="Plano"
        description="Seu plano, o uso da conta e a cobrança, sem letras miúdas."
      />
      <StatusHero state={state} />
      {redeemed && <Banner title="Cupom aplicado." tone="success" />}
      {request && <PendingOrder request={request} />}

      <section className="plan-choose" aria-labelledby="choose-title">
        <header>
          <div>
            <h2 id="choose-title">{request ? "Mudar o pedido" : "Escolha seu plano"}</h2>
            <p>Sem fidelidade. Troque de plano ou de ciclo quando quiser.</p>
          </div>
          <BillingToggle value={billing} onChange={setBilling} />
        </header>
        <PricingCards
          plans={plans}
          billing={billing}
          trialDays={trialDays}
          action={(plan) => {
            const current =
              access.kind === "paid" &&
              access.plan?.code === plan.code &&
              access.billing === billing;
            const requested = request?.plan === plan.code && request.billing === billing;
            return current || requested ? (
              <Button size="lg" variant="outline" disabled className="pricing-cta">
                {current ? "Seu plano atual" : "Pedido enviado"}
              </Button>
            ) : (
              <Button
                asChild
                size="lg"
                variant={plan.code === "pro" ? "secondary" : "default"}
                className="pricing-cta"
              >
                <Link to="/plano/assinar" search={{ plano: plan.code, ciclo: billing }}>
                  Assinar {plan.name} · {brl(priceOf(plan, billing))}
                  <ArrowRight />
                </Link>
              </Button>
            );
          }}
        />
      </section>

      {couponOpen ? (
        <form className="surface plan-coupon" onSubmit={redeem}>
          <Field
            label="Código do cupom"
            value={code}
            onChange={(v) => setCode(v.toUpperCase())}
            placeholder="EX.: LANCAMENTO"
            error={codeError}
          />
          <Button type="submit" disabled={!code.trim() || pending}>
            Aplicar
          </Button>
          <Button type="button" variant="ghost" onClick={() => setCouponOpen(false)}>
            Cancelar
          </Button>
        </form>
      ) : (
        <button type="button" className="coupon-link" onClick={() => setCouponOpen(true)}>
          <Ticket size={16} />
          Tenho um cupom
        </button>
      )}
    </>
  );
}
