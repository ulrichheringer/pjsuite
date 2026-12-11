import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  ArrowRight,
  Bell,
  ChevronRight,
  ChevronsUpDown,
  CreditCard,
  Folder,
  House,
  Lock,
  LogOut,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import {
  getDeliveries,
  getMe,
  getNotifications,
  getPlan,
  getProfile,
  getProject,
  logout,
  planRequiredEvent,
  type Deliveries,
  type PlanState,
  type Project,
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
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { projectJourney } from "@/journey";
import { Tour, takeTourRequest } from "@/tour";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { Avatar, Banner, Blank, Button, Journey, Logo } from "@/ui";

type Shell = {
  unread: number;
  setUnread: (unread: number) => void;
  name: string;
  refreshPlan: () => void;
  startTour: () => void;
};

const ShellContext = createContext<Shell>({
  unread: 0,
  setUnread: () => {},
  name: "",
  refreshPlan: () => {},
  startTour: () => {},
});

export const useShell = () => useContext(ShellContext);

const proSections = ["inicio", "projetos", "clientes", "avisos", "perfil", "plano", "admin"];

export const isProPath = (path: string) =>
  proSections.includes(path.split("/")[1] ?? "") && !path.startsWith("/plano/assinar");

const nav = [
  { to: "/inicio", label: "Início", icon: House },
  { to: "/projetos", label: "Projetos", icon: Folder },
  { to: "/clientes", label: "Clientes", icon: Users },
  { to: "/avisos", label: "Avisos", icon: Bell },
  { to: "/plano", label: "Plano", icon: CreditCard },
] as const;

const segmentLabels: Record<string, string> = {
  inicio: "Início",
  projetos: "Projetos",
  clientes: "Clientes",
  avisos: "Avisos",
  perfil: "Perfil",
  novo: "Novo",
  montagem: "Montagem",
  visibilidade: "Visibilidade",
  revisao: "Revisão",
  contrato: "Contrato",
  compartilhar: "Link do cliente",
  execucao: "Execução",
  entrega: "Entregas",
  conclusao: "Conclusão",
  historico: "Histórico",
  plano: "Plano",
  admin: "Admin",
  usuarios: "Usuários",
  cupons: "Cupons",
  planos: "Planos",
};

const dayMs = 24 * 60 * 60 * 1000;

function PlanNotice({ plan }: { plan?: PlanState }) {
  if (!plan) return null;
  const { kind, endsAt } = plan.access;
  if (kind === "expired") {
    return (
      <div className="plan-notice">
        <Banner title="Seu acesso venceu." tone="warning">
          Seus projetos continuam disponíveis para consulta e seus clientes seguem acessando os
          links. Para voltar a editar, escolha um plano.
        </Banner>
        <Button asChild size="sm">
          <Link to="/plano">Ver planos</Link>
        </Button>
      </div>
    );
  }
  const days = endsAt ? Math.ceil((new Date(endsAt).getTime() - Date.now()) / dayMs) : Infinity;
  if (kind !== "trial" || days > 3) return null;
  return (
    <div className="plan-notice">
      <Banner title={days <= 1 ? "Seu teste termina hoje." : `Seu teste termina em ${days} dias.`}>
        Escolha um plano para continuar editando sem interrupção.
      </Banner>
      <Button asChild size="sm" variant="outline">
        <Link to="/plano">Ver planos</Link>
      </Button>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [unread, setUnread] = useState(0);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const projectId = /^\/projetos\/(\d+)/.exec(path)?.[1];
  const [project, setProject] = useState<Project>();
  const locked = project && String(project.id) === projectId ? lockedTab(project, path) : undefined;
  const [deliveries, setDeliveries] = useState<Deliveries>();
  const [admin, setAdmin] = useState(false);
  const [plan, setPlan] = useState<PlanState>();
  const [blocked, setBlocked] = useState<string>();
  const [touring, setTouring] = useState(false);
  const startTour = useCallback(() => setTouring(true), []);

  useEffect(() => {
    if (path === "/inicio" && takeTourRequest()) setTouring(true);
  }, [path]);
  const refreshPlan = useCallback(() => {
    getPlan().then((outcome) => outcome.kind === "ok" && setPlan(outcome.value));
  }, []);

  useEffect(() => {
    getMe().then((outcome) => {
      if (outcome.kind !== "ok") return;
      setAdmin(outcome.value.admin);
      setEmail(outcome.value.email);
      if (!outcome.value.onboarded) navigate({ to: "/boas-vindas" });
    });
    refreshPlan();
    const onBlocked = (e: Event) => {
      setBlocked((e as CustomEvent<string>).detail);
      refreshPlan();
    };
    window.addEventListener(planRequiredEvent, onBlocked);
    return () => window.removeEventListener(planRequiredEvent, onBlocked);
  }, [refreshPlan]);

  useEffect(() => {
    getProfile().then((outcome) => {
      if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
      if (outcome.kind === "ok") setName(outcome.value.name);
    });
  }, [navigate]);

  useEffect(() => {
    getNotifications().then((outcome) => {
      if (outcome.kind === "ok") setUnread(outcome.value.unread);
    });
  }, [path]);

  useEffect(() => {
    if (!projectId) return setProject(undefined);
    getProject(projectId).then(async (outcome) => {
      if (outcome.kind !== "ok") return;
      setProject(outcome.value);
      const list = outcome.value.status === "signed" ? await getDeliveries(projectId) : undefined;
      setDeliveries(list?.kind === "ok" ? list.value : undefined);
    });
  }, [projectId, path]);

  const section = path.split("/")[1] ?? "";

  async function signOut() {
    await logout();
    navigate({ to: "/entrar" });
  }

  return (
    <ShellContext.Provider value={{ unread, setUnread, name, refreshPlan, startTour }}>
      <SidebarProvider
        style={{ "--sidebar-width": "232px" } as React.CSSProperties}
        className="product pro-product"
      >
        <Sidebar className="pro-sidebar">
          <SidebarHeader>
            <Link to="/inicio" aria-label="PJ Suite, início">
              <Logo />
            </Link>
          </SidebarHeader>
          <SidebarContent>
            <SidebarMenu>
              {nav.map(({ to, label, icon: Icon }) => (
                <SidebarMenuItem key={to}>
                  <SidebarMenuButton asChild isActive={to === `/${section}`}>
                    <Link to={to} data-tour={`nav${to.replace("/", "-")}`}>
                      <Icon />
                      <span>{label}</span>
                      {to === "/avisos" && unread > 0 && (
                        <span className="tab-count">{unread}</span>
                      )}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
              {admin && (
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={section === "admin"}>
                    <Link to="/admin">
                      <ShieldCheck />
                      <span>Admin</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
            </SidebarMenu>
          </SidebarContent>
          <SidebarFooter>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="profile-nav"
                  data-active={section === "perfil"}
                  data-tour="profile"
                  aria-label="Menu da conta"
                >
                  <Avatar name={name || "PJ"} />
                  <span>
                    {name || "Seu perfil"}
                    <small>{email || "Perfil profissional"}</small>
                  </span>
                  <ChevronsUpDown size={16} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" className="account-menu">
                <DropdownMenuLabel>{name || "Sua conta"}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/perfil">
                    <UserRound />
                    Perfil profissional
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/plano">
                    <CreditCard />
                    Plano e cobrança
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={signOut}>
                  <LogOut />
                  Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarFooter>
        </Sidebar>
        <div className="pro-body">
          <Topbar path={path} project={project} unread={unread} />
          <main className="pro-main">
            {section !== "plano" && <PlanNotice plan={plan} />}
            {projectId && (
              <ProjectTabs id={projectId} project={project} deliveries={deliveries} path={path} />
            )}
            {projectId && locked ? <PhaseLocked id={projectId} phase={locked} /> : children}
          </main>
        </div>
      </SidebarProvider>
      {touring && <Tour onClose={() => setTouring(false)} />}
      <AlertDialog open={!!blocked} onOpenChange={(open) => !open && setBlocked(undefined)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Seu plano não permite esta ação</AlertDialogTitle>
            <AlertDialogDescription>{blocked}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Agora não</AlertDialogCancel>
            <AlertDialogAction asChild>
              <Link to="/plano">Ver planos</Link>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ShellContext.Provider>
  );
}

function Topbar({ path, project, unread }: { path: string; project?: Project; unread: number }) {
  const { setOpenMobile } = useSidebar();
  useEffect(() => setOpenMobile(false), [path, setOpenMobile]);

  const segments = path.split("/").filter(Boolean);
  const crumbs = segments.map((segment, i) => {
    const href = "/" + segments.slice(0, i + 1).join("/");
    const label =
      i === 1 && segments[0] === "projetos" && /^\d+$/.test(segment)
        ? (project?.name ?? "Projeto")
        : i === 1 && segments[0] === "clientes" && /^\d+$/.test(segment)
          ? "Editar cliente"
          : segment === "novo"
            ? segments[0] === "projetos"
              ? "Novo projeto"
              : "Novo cliente"
            : i === 3 && segments[2] === "contrato"
              ? `Versão ${segment}`
              : i === 2 && segments[0] === "admin" && /^\d+$/.test(segment)
                ? "Usuário"
                : (segmentLabels[segment] ?? segment);
    return { href, label };
  });

  return (
    <header className="pro-topbar">
      <SidebarTrigger aria-label="Abrir navegação" />
      <nav aria-label="Caminho da página" className="crumbs">
        {crumbs.map((crumb, i) =>
          i === crumbs.length - 1 ? (
            <span key={crumb.href} aria-current="page">
              {crumb.label}
            </span>
          ) : (
            <span key={crumb.href} className="crumb">
              <Link to={crumb.href as "/"}>{crumb.label}</Link>
              <ChevronRight size={14} />
            </span>
          ),
        )}
      </nav>
      <Button asChild variant="ghost" size="icon" className="topbar-bell">
        <Link
          to="/avisos"
          data-tour="bell"
          aria-label={unread ? `${unread} avisos não lidos` : "Abrir avisos"}
        >
          <Bell size={19} />
          {unread > 0 && <span className="bell-dot" />}
        </Link>
      </Button>
    </header>
  );
}

type Phase = "always" | "sent" | "signed";

const projectTabs = [
  { to: "/projetos/$id", label: "Visão geral", match: "", phase: "always", split: false },
  {
    to: "/projetos/$id/montagem",
    label: "Montagem",
    match: "montagem",
    phase: "always",
    split: true,
  },
  {
    to: "/projetos/$id/visibilidade",
    label: "Visibilidade",
    match: "visibilidade",
    phase: "always",
    split: false,
  },
  {
    to: "/projetos/$id/contrato",
    label: "Contrato",
    match: "contrato",
    phase: "always",
    split: false,
  },
  {
    to: "/projetos/$id/compartilhar",
    label: "Link do cliente",
    match: "compartilhar",
    phase: "always",
    split: true,
  },
  { to: "/projetos/$id/revisao", label: "Revisão", match: "revisao", phase: "sent", split: false },
  {
    to: "/projetos/$id/execucao",
    label: "Execução",
    match: "execucao",
    phase: "signed",
    split: true,
  },
  {
    to: "/projetos/$id/entrega",
    label: "Entregas",
    match: "entrega",
    phase: "signed",
    split: false,
  },
  {
    to: "/projetos/$id/historico",
    label: "Histórico",
    match: "historico",
    phase: "always",
    split: true,
  },
] as const;

const phaseHints = {
  always: undefined,
  sent: "Disponível depois que o link for enviado ao cliente",
  signed: "Disponível depois que o cliente assinar",
} satisfies Record<Phase, string | undefined>;

function lockedTab(project: Project | undefined, path: string) {
  const segment = path.split("/")[3] ?? "";
  const match = segment === "conclusao" ? "entrega" : segment;
  const tab = projectTabs.find((t) => t.match === match);
  return tab && tab.phase !== "always" && !reached(project, tab.phase) ? tab.phase : undefined;
}

const lockedCopy = {
  sent: {
    title: "A revisão abre depois do envio.",
    description:
      "Quando o cliente receber o link e pedir uma alteração, você responde por aqui com uma nova versão.",
  },
  signed: {
    title: "Esta etapa abre depois da assinatura.",
    description:
      "Execução e entregas ficam disponíveis quando o cliente assinar o contrato pelo link.",
  },
} satisfies Record<Exclude<Phase, "always">, { title: string; description: string }>;

function PhaseLocked({ id, phase }: { id: string; phase: Exclude<Phase, "always"> }) {
  return (
    <Blank icon={<Lock />} {...lockedCopy[phase]}>
      <Button asChild>
        <Link to="/projetos/$id" params={{ id }}>
          Ver próximo passo
          <ArrowRight />
        </Link>
      </Button>
    </Blank>
  );
}

function reached(project: Project | undefined, phase: Phase) {
  if (!project || phase === "always") return true;
  if (phase === "signed") return project.status === "signed";
  return project.status !== "draft" && project.status !== "final";
}

function ProjectTabs({
  id,
  project,
  deliveries,
  path,
}: {
  id: string;
  project?: Project;
  deliveries?: Deliveries;
  path: string;
}) {
  const current = path.split("/")[3] ?? "";
  const active = current === "conclusao" ? "entrega" : current;
  useEffect(() => {
    document
      .querySelector('.project-tabs-nav [data-active="true"]')
      ?.scrollIntoView?.({ block: "nearest", inline: "center" });
  }, [active]);
  return (
    <div className="project-context">
      <div className="project-context-head">
        <span className="project-icon">
          <Folder size={18} />
        </span>
        <div>
          <strong>{project?.name ?? "Projeto"}</strong>
          <small>{project ? `${project.clientName} · ${project.area}` : "Carregando…"}</small>
        </div>
        {project?.archived && <span className="project-context-status">Arquivado</span>}
        {project && (
          <Journey label="Etapa do projeto" steps={projectJourney(project, deliveries)} />
        )}
      </div>
      <nav className="project-tabs-nav" aria-label="Seções do projeto">
        {projectTabs.map((tab) => {
          const locked = !reached(project, tab.phase);
          return (
            <Link
              key={tab.to}
              to={tab.to}
              params={{ id }}
              data-active={tab.match === active}
              data-locked={locked || undefined}
              title={locked ? phaseHints[tab.phase] : undefined}
              className={tab.split ? "tab-split" : undefined}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
