import { useEffect, useState, type FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { AlertTriangle, ArrowRight, CircleCheck, Clock, XCircle } from "lucide-react";

import {
  eventTitle,
  getDeliveries,
  getExecution,
  getPayments,
  getProject,
  getProjectEvents,
  getShare,
  listClients,
  updateProject,
  type Client,
  type Deliveries,
  type FieldErrors,
  type Project,
  type ProjectInput,
  type Share,
} from "@/api";
import { dateTime, money } from "@/format";
import { nextAction, type NextAction } from "@/journey";
import { ProjectFields } from "@/project-fields";
import { Banner, Button, Loading, PageHeading } from "@/ui";

type Context = {
  share?: Share;
  deliveries?: Deliveries;
  progress?: { done: number; total: number };
  priceCents?: number;
  events: { title: string; at: string }[];
};

const toneIcons = {
  info: Clock,
  warning: AlertTriangle,
  success: CircleCheck,
  danger: XCircle,
} satisfies Record<NextAction["tone"], unknown>;

export const Route = createFileRoute("/projetos/$id")({ component: EditProjectPage });

function EditProjectPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState<Project>();
  const [form, setForm] = useState<ProjectInput>();
  const [clients, setClients] = useState<Pick<Client, "id" | "name">[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [context, setContext] = useState<Context>({ events: [] });

  useEffect(() => {
    Promise.all([
      getShare(id),
      getDeliveries(id),
      getExecution(id),
      getPayments(id),
      getProjectEvents(id),
    ]).then(([share, deliveries, execution, payments, events]) =>
      setContext({
        share: share.kind === "ok" ? share.value : undefined,
        deliveries: deliveries.kind === "ok" ? deliveries.value : undefined,
        progress:
          execution.kind === "ok"
            ? {
                done: execution.value.filter((s) => s.status === "done").length,
                total: execution.value.length,
              }
            : undefined,
        priceCents: payments.kind === "ok" ? payments.value.priceCents : undefined,
        events:
          events.kind === "ok"
            ? events.value.slice(0, 4).map((e) => ({ title: eventTitle(e), at: e.createdAt }))
            : [],
      }),
    );
  }, [id]);

  useEffect(() => {
    Promise.all([getProject(id), listClients()]).then(([current, active]) => {
      if (current.kind === "unauthorized" || active.kind === "unauthorized") {
        return navigate({ to: "/entrar" });
      }
      if (current.kind !== "ok" || active.kind !== "ok") return setFailed(true);
      const { clientId, clientName, name, area, reference, goal, structure } = current.value;
      setProject(current.value);
      setForm({ clientId, name, area, reference, goal, structure });
      setClients(
        active.value.some((c) => c.id === clientId)
          ? active.value
          : [{ id: clientId, name: clientName }, ...active.value],
      );
    });
  }, [id, navigate]);

  if (!project || !form) {
    return (
      <>
        {failed ? (
          <Banner title="Não foi possível carregar o projeto." tone="danger">
            Tente novamente em instantes.
          </Banner>
        ) : (
          <Loading />
        )}
      </>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setPending(true);
    const { clientId, name, area, reference, goal } = form;
    const outcome = await updateProject(id, { clientId, name, area, reference, goal });
    setPending(false);
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    setSaved(outcome.kind === "ok");
    if (outcome.kind === "ok") {
      setErrors({});
      setProject({
        ...project!,
        ...form,
        clientName: clients.find((c) => c.id === form.clientId)?.name ?? project!.clientName,
      });
      return setFailed(false);
    }
    setErrors(outcome.kind === "invalid" ? outcome.errors : {});
    setFailed(outcome.kind === "failed");
  }

  const action = nextAction(project, context.share, context.deliveries, context.progress);
  const ActionIcon = toneIcons[action.tone];

  return (
    <>
      <PageHeading
        title="Visão geral"
        description="Onde o projeto está, o que fazer agora e os dados principais."
      />
      {project.archived && (
        <Banner title="Projeto arquivado." tone="info">
          Projetos arquivados ficam somente para consulta.
        </Banner>
      )}
      <section className="next-action" data-tone={action.tone} aria-labelledby="next-title">
        <span className="next-action-icon">
          <ActionIcon size={20} />
        </span>
        <div>
          <span className="eyebrow">PRÓXIMO PASSO</span>
          <h2 id="next-title">{action.title}</h2>
          <p>{action.text}</p>
        </div>
        <Button asChild>
          <Link to={action.cta.to} params={{ id }}>
            {action.cta.label}
            <ArrowRight />
          </Link>
        </Button>
      </section>
      <div className="page-split">
        <form className="form-surface" onSubmit={submit} noValidate>
          <h2 className="surface-title">Detalhes do projeto</h2>
          {failed && (
            <Banner title="Não foi possível concluir." tone="danger">
              Seus dados foram mantidos. Confira os campos e tente novamente.
            </Banner>
          )}
          {saved && <Banner title="Detalhes salvos." tone="success" />}
          <ProjectFields
            value={form}
            errors={errors}
            clients={clients}
            disabled={project.archived}
            onChange={(next) => {
              setSaved(false);
              setForm(next);
            }}
          />
          <Banner title="Alterações comerciais geram uma nova versão.">
            Contratos já assinados permanecem preservados.
          </Banner>
          {!project.archived && (
            <div className="form-actions">
              <Button type="submit" disabled={pending}>
                {pending ? "Salvando…" : "Salvar alterações"}
              </Button>
            </div>
          )}
        </form>
        <aside className="page-aside">
          <section className="aside-card" aria-labelledby="summary-title">
            <h2 id="summary-title">Resumo</h2>
            <dl className="aside-facts">
              <div>
                <dt>Cliente</dt>
                <dd>
                  <Link to="/clientes/$id" params={{ id: String(project.clientId) }}>
                    {project.clientName}
                  </Link>
                </dd>
              </div>
              <div>
                <dt>Área</dt>
                <dd>{project.area}</dd>
              </div>
              <div>
                <dt>Valor</dt>
                <dd>{context.priceCents ? money.format(context.priceCents / 100) : "A definir"}</dd>
              </div>
              {context.progress && project.status === "signed" && (
                <div>
                  <dt>Etapas</dt>
                  <dd>
                    {context.progress.done} de {context.progress.total}
                  </dd>
                </div>
              )}
            </dl>
          </section>
          {context.events.length > 0 && (
            <section className="aside-card" aria-labelledby="activity-title">
              <h2 id="activity-title">Atividade recente</h2>
              <ol className="aside-activity">
                {context.events.map((e) => (
                  <li key={e.title + e.at}>
                    <strong>{e.title}</strong>
                    <small>{dateTime(e.at)}</small>
                  </li>
                ))}
              </ol>
              <Link to="/projetos/$id/historico" params={{ id }} className="text-link">
                Ver histórico completo
              </Link>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
