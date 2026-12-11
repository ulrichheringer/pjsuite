import { useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Check,
  Clock,
  Compass,
  FileSignature,
  Folder,
  Plus,
  UserPlus,
} from "lucide-react";
import {
  eventSection,
  eventTitle,
  getNotifications,
  getPlan,
  listClients,
  listProjects,
  projectStatusLabels,
  type Notifications,
  type PlanState,
  type Project,
} from "@/api";
import { flow, flowLabels } from "@/flow";
import { useShell } from "@/app-shell";
import { nextStep } from "@/journey";
import { dateTime, until } from "@/format";
import { Badge, Banner, Button, Loading, PageHeading } from "@/ui";

export const Route = createFileRoute("/inicio")({ component: HomePage });

const needsYou: Project["status"][] = ["changes_requested", "refused", "draft", "final"];
const waiting: Project["status"][] = ["sent", "viewed"];

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
}

const today = () =>
  new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });

function HomePage() {
  const navigate = useNavigate();
  const { name, startTour } = useShell();
  const [projects, setProjects] = useState<Project[]>();
  const [clientCount, setClientCount] = useState(0);
  const [notifications, setNotifications] = useState<Notifications>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    Promise.all([listProjects(), listClients(), getNotifications()]).then(
      ([projectList, clients, notices]) => {
        if ([projectList, clients, notices].some((o) => o.kind === "unauthorized")) {
          return navigate({ to: "/entrar" });
        }
        if (projectList.kind !== "ok") return setFailed(true);
        setProjects(projectList.value);
        if (clients.kind === "ok") setClientCount(clients.value.length);
        if (notices.kind === "ok") setNotifications(notices.value);
      },
    );
  }, [navigate]);

  const first = name.split(" ")[0];
  const attention = projects?.filter((p) => needsYou.includes(p.status)) ?? [];
  const stats = [
    { label: "Projetos ativos", value: projects?.length ?? 0, icon: Folder },
    {
      label: "Aguardando cliente",
      value: projects?.filter((p) => waiting.includes(p.status)).length ?? 0,
      icon: Clock,
    },
    {
      label: "Em execução",
      value: projects?.filter((p) => p.status === "signed").length ?? 0,
      icon: FileSignature,
    },
    { label: "Avisos não lidos", value: notifications?.unread ?? 0, icon: Bell },
  ];

  return (
    <>
      <PageHeading
        eyebrow={today().toUpperCase()}
        title={first ? `${greeting()}, ${first}.` : `${greeting()}.`}
      >
        <Button variant="ghost" onClick={startTour}>
          <Compass />
          Tour guiado
        </Button>
        <Button asChild variant="outline">
          <Link to="/clientes/novo">
            <UserPlus />
            Novo cliente
          </Link>
        </Button>
        <Button asChild>
          <Link to="/projetos/novo" data-tour="new-project">
            <Plus />
            Novo projeto
          </Link>
        </Button>
      </PageHeading>
      {failed ? (
        <Banner title="Não foi possível carregar o seu resumo." tone="danger">
          Tente novamente em instantes.
        </Banner>
      ) : !projects ? (
        <Loading />
      ) : !projects.length ? (
        <div className="page-split">
          <Onboarding hasClient={clientCount > 0} />
          <aside className="page-aside">
            <TrialCard />
            <section className="aside-card" aria-labelledby="flow-title">
              <h2 id="flow-title">Como um projeto anda</h2>
              <ol className="aside-steps">
                {flow.map(({ icon: Icon, text }, i) => (
                  <li key={flowLabels[i]}>
                    <span>
                      <Icon size={15} />
                    </span>
                    <div>
                      <strong>{flowLabels[i]}</strong>
                      <small>{text}</small>
                    </div>
                  </li>
                ))}
              </ol>
              <Button variant="outline" onClick={startTour}>
                <Compass />
                Fazer o tour guiado
              </Button>
            </section>
          </aside>
        </div>
      ) : (
        <>
          <dl className="stat-grid">
            {stats.map(({ label, value, icon: Icon }) => (
              <div className="stat-tile" key={label}>
                <dt>
                  <Icon size={16} />
                  {label}
                </dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <div className="home-grid">
            <section className="surface home-panel" aria-labelledby="attention-title">
              <header className="home-panel-head">
                <h2 id="attention-title">Precisa de você</h2>
                <Link to="/projetos" className="text-link">
                  Ver projetos
                </Link>
              </header>
              {attention.length ? (
                <ul className="home-list">
                  {attention.slice(0, 6).map((p) => (
                    <ProjectRow key={p.id} project={p} />
                  ))}
                </ul>
              ) : (
                <p className="home-empty">
                  <Check size={18} />
                  Nada pendente do seu lado. Bom momento para criar.
                </p>
              )}
            </section>
            <section className="surface home-panel" aria-labelledby="activity-title">
              <header className="home-panel-head">
                <h2 id="activity-title">Atividade dos clientes</h2>
                <Link to="/avisos" className="text-link">
                  Ver avisos
                </Link>
              </header>
              {notifications?.items.length ? (
                <ol className="activity-list">
                  {notifications.items.slice(0, 5).map((n) => (
                    <li key={n.id} className={n.read ? undefined : "unread"}>
                      <span className="timeline-node" />
                      <div>
                        <Link
                          to={`/projetos/$id/${eventSection(n.kind)}` as "/projetos/$id/historico"}
                          params={{ id: String(n.projectId) }}
                        >
                          {eventTitle(n)}
                        </Link>
                        <small>
                          {n.projectName} · {dateTime(n.createdAt)}
                        </small>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="home-empty">
                  <Bell size={18} />
                  Quando um cliente visualizar, responder ou assinar, aparece aqui.
                </p>
              )}
            </section>
          </div>
          <section className="surface home-panel" aria-labelledby="recent-title">
            <header className="home-panel-head">
              <h2 id="recent-title">Projetos recentes</h2>
              <Link to="/projetos" className="text-link">
                Todos os projetos
              </Link>
            </header>
            <ul className="home-list">
              {projects.slice(0, 5).map((p) => (
                <ProjectRow key={p.id} project={p} />
              ))}
            </ul>
          </section>
        </>
      )}
    </>
  );
}

function TrialCard() {
  const [plan, setPlan] = useState<PlanState>();
  useEffect(() => {
    getPlan().then((outcome) => outcome.kind === "ok" && setPlan(outcome.value));
  }, []);
  if (!plan || plan.access.kind !== "trial" || !plan.access.endsAt) return null;
  const left = Math.max(
    0,
    Math.ceil((new Date(plan.access.endsAt).getTime() - Date.now()) / 86_400_000),
  );
  return (
    <section className="aside-card" aria-labelledby="trial-title">
      <h2 id="trial-title">Teste grátis do Pro</h2>
      <p>
        {left <= 1 ? "Termina hoje" : `Faltam ${left} dias`}, até {until(plan.access.endsAt)}. Tudo
        liberado, sem cobrança automática.
      </p>
      <span className="trial-bar" aria-hidden="true">
        <i style={{ width: `${(left / plan.trialDays) * 100}%` }} />
      </span>
      <Link to="/plano" className="text-link">
        Ver planos
      </Link>
    </section>
  );
}

function ProjectRow({ project }: { project: Project }) {
  const id = String(project.id);
  const next = nextStep[project.status];
  return (
    <li className="home-row">
      <span className="project-icon">
        <Folder size={18} />
      </span>
      <div>
        <Link to="/projetos/$id" params={{ id }} className="home-row-title">
          {project.name}
        </Link>
        <small>
          {project.clientName} · {project.area}
        </small>
      </div>
      <Badge>{projectStatusLabels[project.status]}</Badge>
      <Link to={next.to} params={{ id }} className="home-row-next">
        {next.label}
        <ArrowRight size={15} />
      </Link>
    </li>
  );
}

function Onboarding({ hasClient }: { hasClient: boolean }) {
  const steps = [
    { done: true, title: "Crie sua conta", text: "Seu espaço de trabalho já está pronto." },
    {
      done: hasClient,
      title: "Cadastre um cliente",
      text: "Nome e contato bastam para começar.",
      to: "/clientes/novo" as const,
    },
    {
      done: false,
      title: "Monte o primeiro projeto",
      text: "Escopo, etapas, prazos e plano de pagamento em um só lugar.",
      to: "/projetos/novo" as const,
    },
    {
      done: false,
      title: "Envie o link para o cliente assinar",
      text: "Ele revisa, pede ajuste ou assina, sem criar conta.",
    },
  ];
  const done = steps.filter((s) => s.done).length;
  return (
    <section className="surface onboarding">
      <h2>Vamos colocar o primeiro projeto de pé.</h2>
      <p>Quatro passos e o seu cliente recebe um link para revisar e assinar.</p>
      <div className="onboarding-meter">
        <span>
          {done} de {steps.length} concluídos
        </span>
        <i>
          <i style={{ width: `${(done / steps.length) * 100}%` }} />
        </i>
      </div>
      <ol>
        {steps.map((step, i) => (
          <li key={step.title} data-done={step.done}>
            <span className="phase-number">{step.done ? <Check size={14} /> : i + 1}</span>
            <div>
              <strong>{step.title}</strong>
              <small>{step.text}</small>
            </div>
            {!step.done && step.to && (
              <Button asChild variant={i === 1 || hasClient ? "default" : "outline"} size="sm">
                <Link to={step.to}>
                  Começar
                  <ArrowUpRight />
                </Link>
              </Button>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
