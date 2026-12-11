import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  accessLabels,
  billingLabels,
  endSubscription,
  getAdminUser,
  listAdminPlans,
  setSubscription,
  type AdminUserDetail,
  type Billing,
  type FieldErrors,
  type Plan,
  type SubscriptionInput,
} from "@/api";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { bytes, date, dateTime, until } from "@/format";
import { AccessTag, AdminTabs } from "@/plan-ui";
import { Banner, Button, Choice, Field, Loading, PageHeading } from "@/ui";

export const Route = createFileRoute("/admin/usuarios/$id")({ component: AdminUserPage });

type Kind = SubscriptionInput["kind"];
const kinds: Kind[] = ["trial", "paid", "comp"];
const sources = { signup: "Cadastro", admin: "Admin", coupon: "Cupom" };

const inDays = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString("sv-SE");
};

const presets = [
  { label: "+7 dias", days: 7 },
  { label: "+14 dias", days: 14 },
  { label: "+30 dias", days: 30 },
  { label: "+1 ano", days: 365 },
];

function AdminUserPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [detail, setDetail] = useState<AdminUserDetail>();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [failed, setFailed] = useState(false);
  const [form, setForm] = useState<SubscriptionInput>({
    plan: "pro",
    kind: "trial",
    billing: null,
    endsOn: inDays(14),
    note: "",
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);

  async function load() {
    const outcome = await getAdminUser(id);
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    if (outcome.kind !== "ok") return setFailed(true);
    setDetail(outcome.value);
  }

  useEffect(() => {
    load();
    listAdminPlans().then((outcome) => outcome.kind === "ok" && setPlans(outcome.value));
  }, [id]);

  if (!detail) {
    return failed ? (
      <Banner title="Não foi possível carregar o usuário." tone="danger" />
    ) : (
      <Loading />
    );
  }

  const { user, usage, history } = detail;
  const set = (patch: Partial<SubscriptionInput>) => setForm({ ...form, ...patch });
  const planName = (code: string) => plans.find((p) => p.code === code)?.name ?? code;

  async function save(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    const outcome = await setSubscription(id, form);
    setPending(false);
    if (outcome.kind === "invalid") return setErrors(outcome.errors);
    setErrors({});
    if (outcome.kind !== "ok") return toast.error("Não foi possível salvar o acesso.");
    toast.success("Acesso atualizado.");
    load();
  }

  async function end() {
    const outcome = await endSubscription(id);
    if (outcome.kind !== "ok") return toast.error("Não foi possível encerrar o acesso.");
    toast.success("Acesso encerrado.");
    load();
  }

  return (
    <>
      <PageHeading eyebrow="ADMINISTRAÇÃO" title={user.name} description={user.email} />
      <AdminTabs />
      <section className="surface plan-current" aria-label="Acesso atual">
        <div>
          <span className="plan-current-name">
            {user.plan ?? "Sem plano ativo"}
            <AccessTag kind={user.kind} />
          </span>
          <small>
            {user.kind === "expired"
              ? `Cadastro em ${date(user.createdAt)}`
              : user.endsAt
                ? `Válido até ${until(user.endsAt)}`
                : "Sem data de término"}
          </small>
        </div>
        <div className="usage">
          <span>Projetos ativos</span>
          <strong>{usage.projects}</strong>
        </div>
        <div className="usage">
          <span>Arquivos</span>
          <strong>{bytes(usage.storageBytes)}</strong>
        </div>
      </section>
      {user.request && (
        <Banner title="Pediu um plano.">
          {user.request.planName} {billingLabels[user.request.billing].toLowerCase()} em{" "}
          {dateTime(user.request.createdAt)}. Ao marcar como pago, o pedido sai da lista.
        </Banner>
      )}

      <div className="admin-columns">
        <form className="surface admin-form" onSubmit={save}>
          <h2>Definir acesso</h2>
          <div className="two-col">
            <Choice
              label="Plano"
              options={plans.map((p) => p.name)}
              value={planName(form.plan)}
              onChange={(name) => set({ plan: plans.find((p) => p.name === name)?.code ?? "pro" })}
            />
            <Choice
              label="Tipo"
              options={kinds.map((k) => accessLabels[k])}
              value={accessLabels[form.kind]}
              onChange={(label) => {
                const kind = kinds.find((k) => accessLabels[k] === label) ?? "trial";
                set({
                  kind,
                  billing: kind === "paid" ? (form.billing ?? "month") : null,
                  endsOn: kind === "comp" ? null : (form.endsOn ?? inDays(30)),
                });
              }}
            />
          </div>
          {form.kind === "paid" && (
            <Choice
              label="Cobrança"
              options={["Mensal", "Anual"]}
              value={billingLabels[form.billing ?? "month"]}
              onChange={(label) => {
                const billing: Billing = label === "Anual" ? "year" : "month";
                set({ billing, endsOn: inDays(billing === "year" ? 365 : 30) });
              }}
            />
          )}
          <div className="field">
            <span className="field-label">Válido até</span>
            <div className="admin-dates">
              {form.kind === "comp" && (
                <Button
                  type="button"
                  size="sm"
                  variant={form.endsOn === null ? "default" : "outline"}
                  onClick={() => set({ endsOn: null })}
                >
                  Sem término
                </Button>
              )}
              {presets.map((p) => (
                <Button
                  key={p.label}
                  type="button"
                  size="sm"
                  variant={form.endsOn === inDays(p.days) ? "default" : "outline"}
                  onClick={() => set({ endsOn: inDays(p.days) })}
                >
                  {p.label}
                </Button>
              ))}
            </div>
          </div>
          {form.endsOn !== null && (
            <Field
              label="Data de término"
              type="date"
              value={form.endsOn}
              onChange={(v) => set({ endsOn: v })}
              error={errors.endsOn}
            />
          )}
          <Field
            label="Nota interna"
            value={form.note}
            onChange={(v) => set({ note: v })}
            placeholder="Ex.: Pix recebido em 10/12"
          />
          {(errors.plan || errors.kind || errors.billing) && (
            <Banner title={errors.plan ?? errors.kind ?? errors.billing} tone="danger" />
          )}
          <div className="form-actions">
            <Button type="submit" disabled={pending}>
              Salvar acesso
            </Button>
            {user.kind !== "expired" && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button type="button" variant="ghost">
                    Encerrar acesso
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Encerrar o acesso de {user.name}?</AlertDialogTitle>
                    <AlertDialogDescription>
                      A conta fica só leitura agora. Os clientes continuam acessando os links.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction onClick={end}>Encerrar</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        </form>

        <section className="surface">
          <h2>Histórico</h2>
          <ol className="admin-history">
            {history.map((h) => (
              <li key={h.id} data-ended={!!h.endedAt}>
                <strong>
                  {h.plan} · {accessLabels[h.kind]}
                  {h.billing && ` ${billingLabels[h.billing].toLowerCase()}`}
                </strong>
                <small>
                  {date(h.startsAt)} → {h.endsAt ? until(h.endsAt) : "sem término"}
                  {h.endedAt && ` · encerrado em ${date(h.endedAt)}`}
                </small>
                <small>
                  {sources[h.source]}
                  {h.coupon && ` ${h.coupon}`}
                  {h.grantedBy && ` · por ${h.grantedBy}`}
                  {h.note && ` · ${h.note}`}
                </small>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
