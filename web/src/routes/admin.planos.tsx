import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { listAdminPlans, savePlan, type FieldErrors, type Plan } from "@/api";
import { Switch } from "@/components/ui/switch";
import { amountMask, amountText, parseAmount } from "@/format";
import { AdminTabs } from "@/plan-ui";
import { Banner, Button, Field, Loading, PageHeading } from "@/ui";

export const Route = createFileRoute("/admin/planos")({ component: AdminPlans });

const digits = (v: string) => v.replace(/\D/g, "").slice(0, 6);

type Draft = {
  name: string;
  monthly: string;
  yearly: string;
  maxProjects: string;
  storageGb: string;
  branding: boolean;
};

const toDraft = (p: Plan): Draft => ({
  name: p.name,
  monthly: amountText(p.monthlyCents),
  yearly: amountText(p.yearlyCents),
  maxProjects: String(p.maxProjects),
  storageGb: String(Math.round(p.storageMb / 1024)),
  branding: p.branding,
});

function PlanForm({ plan, onSaved }: { plan: Plan; onSaved: () => void }) {
  const [draft, setDraft] = useState(() => toDraft(plan));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);
  const set = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    const outcome = await savePlan({
      ...plan,
      name: draft.name,
      monthlyCents: parseAmount(draft.monthly) ?? -1,
      yearlyCents: parseAmount(draft.yearly) ?? -1,
      maxProjects: Number(draft.maxProjects || 0),
      storageMb: Number(draft.storageGb || 0) * 1024,
      branding: draft.branding,
    });
    setPending(false);
    if (outcome.kind === "invalid") return setErrors(outcome.errors);
    setErrors({});
    if (outcome.kind !== "ok") return toast.error("Não foi possível salvar o plano.");
    toast.success(`Plano ${draft.name} salvo.`);
    onSaved();
  }

  return (
    <form className="surface admin-form" onSubmit={submit}>
      <h2>{plan.name}</h2>
      <Field
        label="Nome"
        value={draft.name}
        onChange={(v) => set({ name: v })}
        error={errors.name}
      />
      <div className="two-col">
        <Field
          label="Preço mensal"
          prefix="R$"
          value={draft.monthly}
          onChange={(v) => set({ monthly: v })}
          mask={amountMask}
          inputMode="decimal"
          error={errors.price}
        />
        <Field
          label="Preço anual"
          prefix="R$"
          value={draft.yearly}
          onChange={(v) => set({ yearly: v })}
          mask={amountMask}
          inputMode="decimal"
        />
      </div>
      <div className="two-col">
        <Field
          label="Projetos ativos"
          value={draft.maxProjects}
          onChange={(v) => set({ maxProjects: digits(v) })}
          inputMode="numeric"
          hint="0 = ilimitado"
          error={errors.maxProjects}
        />
        <Field
          label="Espaço em GB"
          value={draft.storageGb}
          onChange={(v) => set({ storageGb: digits(v) })}
          inputMode="numeric"
          error={errors.storageMb}
        />
      </div>
      <div className="switch-row">
        <label htmlFor={`branding-${plan.id}`}>Mostrar selo PJ Suite no portal do cliente</label>
        <Switch
          id={`branding-${plan.id}`}
          checked={draft.branding}
          onCheckedChange={(branding) => set({ branding })}
        />
      </div>
      <div className="form-actions">
        <Button type="submit" disabled={pending}>
          Salvar
        </Button>
      </div>
    </form>
  );
}

function AdminPlans() {
  const navigate = useNavigate();
  const [plans, setPlans] = useState<Plan[]>();
  const [failed, setFailed] = useState(false);

  async function load() {
    const outcome = await listAdminPlans();
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    if (outcome.kind !== "ok") return setFailed(true);
    setPlans(outcome.value);
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <>
      <PageHeading
        eyebrow="ADMINISTRAÇÃO"
        title="Planos"
        description="Preços, limites e recursos de cada plano."
      />
      <AdminTabs />
      <Banner title="Mudanças valem na hora para todos os assinantes do plano." />
      {failed ? (
        <Banner title="Não foi possível carregar os planos." tone="danger" />
      ) : !plans ? (
        <Loading />
      ) : (
        <div className="admin-columns">
          {plans.map((p) => (
            <PlanForm key={p.id} plan={p} onSaved={load} />
          ))}
        </div>
      )}
    </>
  );
}
