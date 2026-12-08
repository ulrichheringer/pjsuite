import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Bell, ChevronRight, Folder, House, Settings, Users } from "lucide-react";
import {
  getDeliveries,
  getNotifications,
  getProfile,
  getProject,
  type Deliveries,
  type Project,
} from "@/api";
import { projectJourney } from "@/journey";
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
import { Avatar, Button, Journey, Logo } from "@/ui";

type Shell = { unread: number; setUnread: (unread: number) => void; name: string };

const ShellContext = createContext<Shell>({ unread: 0, setUnread: () => {}, name: "" });

export const useShell = () => useContext(ShellContext);

const proSections = ["inicio", "projetos", "clientes", "avisos", "perfil"];

export const isProPath = (path: string) => proSections.includes(path.split("/")[1] ?? "");

const nav = [
  { to: "/inicio", label: "Início", icon: House },
  { to: "/projetos", label: "Projetos", icon: Folder },
  { to: "/clientes", label: "Clientes", icon: Users },
  { to: "/avisos", label: "Avisos", icon: Bell },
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
};

export function AppShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [unread, setUnread] = useState(0);
  const [name, setName] = useState("");
  const projectId = /^\/projetos\/(\d+)/.exec(path)?.[1];
  const [project, setProject] = useState<Project>();
  const [deliveries, setDeliveries] = useState<Deliveries>();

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

  return (
    <ShellContext.Provider value={{ unread, setUnread, name }}>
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
                    <Link to={to}>
                      <Icon />
                      <span>{label}</span>
                      {to === "/avisos" && unread > 0 && (
                        <span className="tab-count">{unread}</span>
                      )}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarContent>
          <SidebarFooter>
            <Button asChild variant="ghost" className="profile-nav">
              <Link to="/perfil" data-active={section === "perfil"}>
                <Avatar name={name || "PJ"} />
                <span>
                  {name || "Seu perfil"}
                  <small>Perfil profissional</small>
                </span>
                <Settings size={16} />
              </Link>
            </Button>
          </SidebarFooter>
        </Sidebar>
        <div className="pro-body">
          <Topbar path={path} project={project} unread={unread} />
          <main className="pro-main">
            {projectId && (
              <ProjectTabs id={projectId} project={project} deliveries={deliveries} path={path} />
            )}
            {children}
          </main>
        </div>
      </SidebarProvider>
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
        <Link to="/avisos" aria-label={unread ? `${unread} avisos não lidos` : "Abrir avisos"}>
          <Bell size={19} />
          {unread > 0 && <span className="bell-dot" />}
        </Link>
      </Button>
    </header>
  );
}

const projectTabs = [
  { to: "/projetos/$id", label: "Detalhes", match: "" },
  { to: "/projetos/$id/montagem", label: "Montagem", match: "montagem" },
  { to: "/projetos/$id/visibilidade", label: "Visibilidade", match: "visibilidade" },
  { to: "/projetos/$id/revisao", label: "Revisão", match: "revisao" },
  { to: "/projetos/$id/contrato", label: "Contrato", match: "contrato" },
  { to: "/projetos/$id/compartilhar", label: "Link do cliente", match: "compartilhar" },
  { to: "/projetos/$id/execucao", label: "Execução", match: "execucao" },
  { to: "/projetos/$id/entrega", label: "Entregas", match: "entrega" },
  { to: "/projetos/$id/historico", label: "Histórico", match: "historico" },
] as const;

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
        {projectTabs.map((tab) => (
          <Link
            key={tab.to}
            to={tab.to}
            params={{ id }}
            data-active={tab.match === active}
            className={tab.match === "execucao" ? "tab-split" : undefined}
          >
            {tab.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
