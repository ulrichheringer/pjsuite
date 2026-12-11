import { useEffect, useState, type FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  Barcode,
  Check,
  CreditCard,
  Lock,
  Mail,
  QrCode,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import {
  billingLabels,
  getMe,
  getPlan,
  getProfile,
  paymentLabels,
  requestPlan,
  type Billing,
  type FieldErrors,
  type Order,
  type PaymentMethod,
  type PlanState,
} from "@/api";
import { perMonth, taxIdMask } from "@/format";
import { brl, planFeatures, priceOf } from "@/pricing";
import { Banner, Button, Field, Loading, Logo } from "@/ui";

type Search = { plano?: string; ciclo?: Billing };

export const Route = createFileRoute("/plano_/assinar")({
  component: Checkout,
  validateSearch: (search: Record<string, unknown>): Search => ({
    plano: typeof search.plano === "string" ? search.plano : undefined,
    ciclo: search.ciclo === "year" ? "year" : search.ciclo === "month" ? "month" : undefined,
  }),
});

const methods: { id: PaymentMethod; icon: typeof QrCode; hint: string }[] = [
  { id: "pix", icon: QrCode, hint: "Confirmação na hora" },
  { id: "boleto", icon: Barcode, hint: "Compensa em até 2 dias úteis" },
  { id: "card", icon: CreditCard, hint: "Link de pagamento seguro" },
];

function Checkout() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const [state, setState] = useState<PlanState>();
  const [order, setOrder] = useState<Order>({
    plan: search.plano ?? "pro",
    billing: search.ciclo ?? "month",
    payerName: "",
    taxId: "",
    billingEmail: "",
    paymentMethod: "pix",
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    Promise.all([getPlan(), getMe(), getProfile()]).then(([plan, me, profile]) => {
      if (plan.kind === "unauthorized") return navigate({ to: "/entrar" });
      if (plan.kind !== "ok") return setFailed(true);
      setState(plan.value);
      const saved = plan.value.request;
      setOrder((o) => ({
        ...o,
        payerName:
          saved?.payerName ||
          (profile.kind === "ok" ? profile.value.businessName || profile.value.name : ""),
        taxId: saved?.taxId ? taxIdMask(saved.taxId) : "",
        billingEmail: saved?.billingEmail || (me.kind === "ok" ? me.value.email : ""),
        paymentMethod: saved?.paymentMethod ?? o.paymentMethod,
      }));
    });
  }, [navigate]);

  const set = (patch: Partial<Order>) => setOrder({ ...order, ...patch });
  const plan = state?.plans.find((p) => p.code === order.plan) ?? state?.plans.at(-1);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    const outcome = await requestPlan({ ...order, plan: plan?.code ?? order.plan });
    setPending(false);
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    setFailed(outcome.kind === "failed");
    setErrors(outcome.kind === "invalid" ? outcome.errors : {});
    if (outcome.kind === "ok") {
      setDone(true);
      window.scrollTo?.({ top: 0 });
    }
  }

  return (
    <div className="product checkout">
      <header className="checkout-top">
        <Link to="/inicio" aria-label="PJ Suite, início">
          <Logo />
        </Link>
        <span>
          <Lock size={14} />
          Pedido seguro
        </span>
      </header>
      {!state || !plan ? (
        failed ? (
          <Banner title="Não foi possível carregar os planos." tone="danger" />
        ) : (
          <Loading />
        )
      ) : done ? (
        <Done
          planName={plan.name}
          billing={order.billing}
          email={order.billingEmail}
          method={order.paymentMethod}
        />
      ) : (
        <form className="checkout-grid" onSubmit={submit} noValidate>
          <div className="checkout-main">
            <Link to="/plano" className="checkout-back">
              <ArrowLeft size={16} />
              Voltar aos planos
            </Link>
            <h1>Assinar o PJ Suite</h1>
            <p className="checkout-lead">
              Você não paga nada agora. Confirmamos o pedido e enviamos a cobrança por e-mail.
            </p>

            <fieldset className="checkout-step">
              <legend>
                <span>1</span>Plano
              </legend>
              <div className="choice-tiles" role="radiogroup" aria-label="Plano">
                {state.plans.map((p) => (
                  <button
                    key={p.code}
                    type="button"
                    role="radio"
                    aria-checked={p.code === plan.code}
                    className="choice-tile"
                    onClick={() => set({ plan: p.code })}
                  >
                    <span className="choice-dot" />
                    <strong>{p.name}</strong>
                    <small>
                      {p.maxProjects ? `Até ${p.maxProjects} projetos` : "Projetos ilimitados"}
                    </small>
                  </button>
                ))}
              </div>
              <div className="choice-tiles" role="radiogroup" aria-label="Ciclo">
                {(["month", "year"] as const).map((b) => (
                  <button
                    key={b}
                    type="button"
                    role="radio"
                    aria-checked={order.billing === b}
                    className="choice-tile"
                    onClick={() => set({ billing: b })}
                  >
                    <span className="choice-dot" />
                    <strong>{billingLabels[b]}</strong>
                    <small>
                      {b === "month"
                        ? `${brl(plan.monthlyCents)} por mês`
                        : `${brl(plan.yearlyCents)} por ano · ${brl(perMonth(plan.yearlyCents))}/mês`}
                    </small>
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="checkout-step">
              <legend>
                <span>2</span>Dados de cobrança
              </legend>
              <Field
                label="Nome ou razão social"
                autoComplete="organization"
                value={order.payerName}
                onChange={(v) => set({ payerName: v })}
                error={errors.payerName}
                required
              />
              <div className="two-col">
                <Field
                  label="CPF ou CNPJ"
                  inputMode="numeric"
                  value={order.taxId}
                  onChange={(v) => set({ taxId: v })}
                  mask={taxIdMask}
                  placeholder="000.000.000-00"
                  error={errors.taxId}
                  required
                />
                <Field
                  label="E-mail para cobrança"
                  type="email"
                  autoComplete="email"
                  value={order.billingEmail}
                  onChange={(v) => set({ billingEmail: v })}
                  error={errors.billingEmail}
                  required
                />
              </div>
            </fieldset>

            <fieldset className="checkout-step">
              <legend>
                <span>3</span>Forma de pagamento
              </legend>
              <div className="pay-tiles" role="radiogroup" aria-label="Forma de pagamento">
                {methods.map(({ id, icon: Icon, hint }) => (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={order.paymentMethod === id}
                    className="choice-tile"
                    onClick={() => set({ paymentMethod: id })}
                  >
                    <Icon size={20} />
                    <strong>{paymentLabels[id]}</strong>
                    <small>{hint}</small>
                  </button>
                ))}
              </div>
            </fieldset>
          </div>

          <aside className="checkout-summary" aria-label="Resumo do pedido">
            <div className="checkout-card">
              <span className="eyebrow">RESUMO</span>
              <div className="summary-plan">
                <strong>PJ Suite {plan.name}</strong>
                <span>{billingLabels[order.billing]}</span>
              </div>
              <ul className="summary-features">
                {planFeatures(plan)
                  .slice(0, 3)
                  .map((f) => (
                    <li key={f}>
                      <Check size={14} />
                      {f}
                    </li>
                  ))}
              </ul>
              <dl className="summary-lines">
                <div>
                  <dt>{order.billing === "month" ? "Mensalidade" : "Anuidade"}</dt>
                  <dd>{brl(priceOf(plan, order.billing))}</dd>
                </div>
                {order.billing === "year" && (
                  <div>
                    <dt>Equivale por mês</dt>
                    <dd>{brl(perMonth(plan.yearlyCents))}</dd>
                  </div>
                )}
                <div className="summary-today">
                  <dt>Pago hoje</dt>
                  <dd>{brl(0)}</dd>
                </div>
              </dl>
              {failed && <Banner title="Não foi possível enviar o pedido." tone="danger" />}
              <Button type="submit" size="lg" disabled={pending} className="summary-submit">
                {pending ? "Enviando…" : "Confirmar pedido"}
              </Button>
              <ul className="summary-trust">
                <li>
                  <Mail size={14} />
                  Cobrança por {paymentLabels[order.paymentMethod]} enviada por e-mail
                </li>
                <li>
                  <RefreshCw size={14} />
                  Sem fidelidade, troque quando quiser
                </li>
                <li>
                  <ShieldCheck size={14} />
                  Seus dados de cobrança ficam só com a gente
                </li>
              </ul>
            </div>
          </aside>
        </form>
      )}
    </div>
  );
}

function Done({
  planName,
  billing,
  email,
  method,
}: {
  planName: string;
  billing: Billing;
  email: string;
  method: PaymentMethod;
}) {
  return (
    <section className="checkout-done" aria-live="polite">
      <span className="done-mark">
        <Check size={32} />
      </span>
      <h1>Pedido confirmado!</h1>
      <p>
        PJ Suite {planName}, {billingLabels[billing].toLowerCase()}. Já estamos preparando sua
        cobrança.
      </p>
      <ol className="done-steps">
        <li data-done="true">
          <span>
            <Check size={12} />
          </span>
          <div>
            <strong>Pedido recebido</strong>
            <small>Agora mesmo</small>
          </div>
        </li>
        <li>
          <span>2</span>
          <div>
            <strong>Cobrança por {paymentLabels[method]}</strong>
            <small>Enviada para {email} em até 1 dia útil</small>
          </div>
        </li>
        <li>
          <span>3</span>
          <div>
            <strong>Plano ativado</strong>
            <small>Assim que o pagamento for confirmado</small>
          </div>
        </li>
      </ol>
      <div className="done-actions">
        <Button asChild size="lg">
          <Link to="/inicio">Voltar ao início</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link to="/plano">Ver meu plano</Link>
        </Button>
      </div>
    </section>
  );
}
