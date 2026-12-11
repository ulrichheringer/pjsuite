import { Link } from "@tanstack/react-router";
import { accessLabels, type AccessKind } from "@/api";

const tones: Record<AccessKind, string> = {
  trial: "info",
  paid: "success",
  comp: "success",
  expired: "warning",
};

export function AccessTag({ kind }: { kind: AccessKind }) {
  return <span className={`status ${tones[kind]}`}>{accessLabels[kind]}</span>;
}

const adminTabs = [
  { to: "/admin", label: "Resumo" },
  { to: "/admin/usuarios", label: "Usuários" },
  { to: "/admin/cupons", label: "Cupons" },
  { to: "/admin/planos", label: "Planos" },
] as const;

export function AdminTabs() {
  return (
    <nav className="project-tabs-nav admin-tabs" aria-label="Seções do admin">
      {adminTabs.map((tab) => (
        <Link
          key={tab.to}
          to={tab.to}
          activeOptions={{ exact: tab.to === "/admin" }}
          activeProps={{ "data-active": true } as object}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
