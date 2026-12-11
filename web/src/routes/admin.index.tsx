import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import {
  billingLabels,
  getAdminSummary,
  listAdminUsers,
  type AdminSummary,
  type AdminUser,
} from "@/api";
import { dateTime, money } from "@/format";
import { AdminTabs } from "@/plan-ui";
import { Banner, Loading, PageHeading } from "@/ui";

export const Route = createFileRoute("/admin/")({ component: AdminHome });

function AdminHome() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState<AdminSummary>();
  const [requests, setRequests] = useState<AdminUser[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    Promise.all([getAdminSummary(), listAdminUsers("", "request")]).then(([sum, users]) => {
      if (sum.kind === "unauthorized") return navigate({ to: "/entrar" });
      if (sum.kind !== "ok") return setFailed(true);
      setSummary(sum.value);
      if (users.kind === "ok") setRequests(users.value);
    });
  }, [navigate]);

  const stats = summary && [
    { label: "Receita mensal", value: money.format(summary.mrrCents / 100), to: "paid" },
    { label: "Pagantes", value: summary.paid, to: "paid" },
    { label: "Em teste", value: summary.trials, to: "trial" },
    { label: "Testes vencendo", value: summary.trialsEnding, to: "trial" },
    { label: "Cortesias", value: summary.comp, to: "comp" },
    { label: "Vencidos", value: summary.expired, to: "expired" },
    { label: "Usuários", value: summary.users, to: "" },
    { label: "Cupons ativos", value: summary.activeCoupons },
  ];

  return (
    <>
      <PageHeading
        eyebrow="ADMINISTRAÇÃO"
        title="Admin"
        description="Receita, assinantes e pedidos de plano em um só lugar."
      />
      <AdminTabs />
      {failed ? (
        <Banner title="Não foi possível carregar o resumo." tone="danger">
          Tente novamente em instantes.
        </Banner>
      ) : !stats ? (
        <Loading />
      ) : (
        <>
          <dl className="stat-grid">
            {stats.map((s) => (
              <div className="stat-tile" key={s.label}>
                <dt>{s.label}</dt>
                <dd>
                  {s.to === undefined ? (
                    s.value
                  ) : (
                    <Link to="/admin/usuarios" search={{ status: s.to }}>
                      {s.value}
                    </Link>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <section className="surface">
            <h2>Pedidos de plano</h2>
            {!requests.length ? (
              <p className="muted">Nenhum pedido em aberto.</p>
            ) : (
              <ul className="admin-list">
                {requests.map((u) => (
                  <li key={u.id}>
                    <Link to="/admin/usuarios/$id" params={{ id: String(u.id) }}>
                      <span>
                        <strong>{u.name}</strong>
                        <small>{u.email}</small>
                      </span>
                      <span>
                        {u.request!.planName} · {billingLabels[u.request!.billing].toLowerCase()}
                        <small>{dateTime(u.request!.createdAt)}</small>
                      </span>
                      <ArrowRight size={16} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </>
  );
}
