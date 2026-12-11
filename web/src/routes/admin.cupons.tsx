import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  createCoupon,
  disableCoupon,
  listAdminPlans,
  listCoupons,
  type Coupon,
  type CouponInput,
  type FieldErrors,
  type Plan,
} from "@/api";
import { until } from "@/format";
import { AdminTabs } from "@/plan-ui";
import { Banner, Blank, Button, Choice, Field, Loading, PageHeading } from "@/ui";

export const Route = createFileRoute("/admin/cupons")({ component: AdminCoupons });

const kindLabels = { trial: "Teste grátis", comp: "Cortesia" } as const;
const digits = (v: string) => v.replace(/\D/g, "").slice(0, 4);

const blank = {
  code: "",
  plan: "pro",
  kind: "trial",
  days: "30",
  max: "",
  expiresOn: "",
  note: "",
};

function describe(c: Coupon, plans: Plan[]) {
  const plan = plans.find((p) => p.code === c.plan)?.name ?? c.plan;
  const span = c.days ? `${c.days} dias` : "sem término";
  return `${kindLabels[c.kind]} do ${plan} · ${span}`;
}

function AdminCoupons() {
  const navigate = useNavigate();
  const [coupons, setCoupons] = useState<Coupon[]>();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);

  async function load() {
    const outcome = await listCoupons();
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    if (outcome.kind === "ok") setCoupons(outcome.value);
  }

  useEffect(() => {
    load();
    listAdminPlans().then((outcome) => outcome.kind === "ok" && setPlans(outcome.value));
  }, []);

  const set = (patch: Partial<typeof blank>) => setForm({ ...form, ...patch });
  const planName = (code: string) => plans.find((p) => p.code === code)?.name ?? code;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const input: CouponInput = {
      code: form.code,
      plan: form.plan,
      kind: form.kind as CouponInput["kind"],
      days: form.days ? Number(form.days) : null,
      maxRedemptions: form.max ? Number(form.max) : null,
      expiresOn: form.expiresOn || null,
      note: form.note,
    };
    setPending(true);
    const outcome = await createCoupon(input);
    setPending(false);
    if (outcome.kind === "invalid") return setErrors(outcome.errors);
    setErrors({});
    if (outcome.kind !== "ok") return toast.error("Não foi possível criar o cupom.");
    toast.success(`Cupom ${input.code.toUpperCase()} criado.`);
    setForm(blank);
    load();
  }

  async function disable(c: Coupon) {
    const outcome = await disableCoupon(c.id);
    if (outcome.kind !== "ok") return toast.error("Não foi possível desativar o cupom.");
    load();
  }

  return (
    <>
      <PageHeading
        eyebrow="ADMINISTRAÇÃO"
        title="Cupons"
        description="Crie e acompanhe cupons de desconto e cortesia."
      />
      <AdminTabs />
      <div className="admin-columns">
        <form className="surface admin-form" onSubmit={submit}>
          <h2>Novo cupom</h2>
          <Field
            label="Código"
            value={form.code}
            onChange={(v) => set({ code: v.toUpperCase().replace(/[^A-Z0-9-]/g, "") })}
            placeholder="LANCAMENTO"
            error={errors.code}
            required
          />
          <div className="two-col">
            <Choice
              label="Tipo"
              options={Object.values(kindLabels)}
              value={kindLabels[form.kind as keyof typeof kindLabels]}
              onChange={(label) =>
                set({ kind: label === kindLabels.comp ? "comp" : "trial", days: form.days || "30" })
              }
            />
            <Choice
              label="Plano"
              options={plans.map((p) => p.name)}
              value={planName(form.plan)}
              onChange={(name) => set({ plan: plans.find((p) => p.name === name)?.code ?? "pro" })}
            />
          </div>
          <div className="two-col">
            <Field
              label="Duração em dias"
              value={form.days}
              onChange={(v) => set({ days: digits(v) })}
              inputMode="numeric"
              hint={form.kind === "comp" ? "Vazio = sem término" : undefined}
              error={errors.days}
            />
            <Field
              label="Limite de usos"
              value={form.max}
              onChange={(v) => set({ max: digits(v) })}
              inputMode="numeric"
              hint="Vazio = ilimitado"
              error={errors.maxRedemptions}
            />
          </div>
          <Field
            label="Válido para resgate até"
            type="date"
            value={form.expiresOn}
            onChange={(v) => set({ expiresOn: v })}
            hint="Vazio = sem prazo"
            error={errors.expiresOn}
          />
          <Field label="Nota interna" value={form.note} onChange={(v) => set({ note: v })} />
          {errors.kind && <Banner title={errors.kind} tone="danger" />}
          <div className="form-actions">
            <Button type="submit" disabled={pending || !form.code}>
              Criar cupom
            </Button>
          </div>
        </form>

        <section className="surface">
          <h2>Cupons</h2>
          {!coupons ? (
            <Loading />
          ) : !coupons.length ? (
            <Blank title="Nenhum cupom ainda." description="Crie o primeiro ao lado." />
          ) : (
            <ul className="admin-list admin-coupons">
              {coupons.map((c) => {
                const expired = c.expiresAt && new Date(c.expiresAt) < new Date();
                const exhausted = c.maxRedemptions !== null && c.redemptions >= c.maxRedemptions;
                const active = !c.disabled && !expired && !exhausted;
                return (
                  <li key={c.id} data-active={active}>
                    <span>
                      <strong className="coupon-code">{c.code}</strong>
                      <small>{describe(c, plans)}</small>
                    </span>
                    <span>
                      {c.redemptions}
                      {c.maxRedemptions !== null && ` de ${c.maxRedemptions}`} usos
                      <small>
                        {c.disabled
                          ? "Desativado"
                          : expired
                            ? "Expirado"
                            : exhausted
                              ? "Esgotado"
                              : c.expiresAt
                                ? `Resgate até ${until(c.expiresAt)}`
                                : "Sem prazo"}
                      </small>
                    </span>
                    {active && (
                      <Button size="sm" variant="ghost" onClick={() => disable(c)}>
                        Desativar
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
