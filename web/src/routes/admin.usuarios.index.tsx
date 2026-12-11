import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { listAdminUsers, type AdminUser } from "@/api";
import { Input } from "@/components/ui/input";
import { date, until } from "@/format";
import { AccessTag, AdminTabs } from "@/plan-ui";
import { Banner, Blank, Loading, PageHeading } from "@/ui";

const filters = [
  { value: "", label: "Todos" },
  { value: "request", label: "Com pedido" },
  { value: "trial", label: "Teste" },
  { value: "paid", label: "Pagos" },
  { value: "comp", label: "Cortesia" },
  { value: "expired", label: "Vencidos" },
];

export const Route = createFileRoute("/admin/usuarios/")({
  component: AdminUsers,
  validateSearch: (search: Record<string, unknown>): { status?: string } => ({
    status: typeof search.status === "string" && search.status ? search.status : undefined,
  }),
});

function AdminUsers() {
  const navigate = useNavigate();
  const { status = "" } = Route.useSearch();
  const [q, setQ] = useState("");
  const [users, setUsers] = useState<AdminUser[]>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      listAdminUsers(q, status).then((outcome) => {
        if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
        if (outcome.kind !== "ok") return setFailed(true);
        setUsers(outcome.value);
      });
    }, 200);
    return () => clearTimeout(timer);
  }, [q, status, navigate]);

  return (
    <>
      <PageHeading
        eyebrow="ADMINISTRAÇÃO"
        title="Usuários"
        description="Contas, planos e acessos de cada profissional."
      />
      <AdminTabs />
      <div className="admin-toolbar">
        <label className="admin-search">
          <Search size={16} />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nome ou e-mail"
            aria-label="Buscar usuários"
          />
        </label>
        <div className="filter-pills" role="group" aria-label="Filtrar por situação">
          {filters.map((f) => (
            <Link
              key={f.value}
              to="/admin/usuarios"
              search={{ status: f.value || undefined }}
              data-active={status === f.value}
            >
              {f.label}
            </Link>
          ))}
        </div>
      </div>
      {failed ? (
        <Banner title="Não foi possível carregar os usuários." tone="danger" />
      ) : !users ? (
        <Loading />
      ) : !users.length ? (
        <Blank title="Nenhum usuário encontrado." description="Ajuste a busca ou o filtro." />
      ) : (
        <ul className="surface admin-list admin-users">
          {users.map((u) => (
            <li key={u.id}>
              <Link to="/admin/usuarios/$id" params={{ id: String(u.id) }}>
                <span>
                  <strong>{u.name}</strong>
                  <small>{u.email}</small>
                </span>
                <span>
                  {u.plan ?? "—"}
                  <small>
                    {u.kind === "expired"
                      ? `Cadastro em ${date(u.createdAt)}`
                      : u.endsAt
                        ? `Até ${until(u.endsAt)}`
                        : "Sem término"}
                  </small>
                </span>
                <span>
                  {u.projects} {u.projects === 1 ? "projeto" : "projetos"}
                  {u.request && <small className="admin-flag">Pediu plano</small>}
                </span>
                <AccessTag kind={u.kind} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
