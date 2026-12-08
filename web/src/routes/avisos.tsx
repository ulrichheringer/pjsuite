import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowUpRight, Bell, CheckCheck } from "lucide-react";
import {
  eventSection,
  eventTitle,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type Notifications,
} from "@/api";
import { useShell } from "@/app-shell";
import { Banner, Blank, Button, Loading, PageHeading } from "@/ui";
import { dateTime } from "@/format";

export const Route = createFileRoute("/avisos")({ component: NoticesPage });

function NoticesPage() {
  const navigate = useNavigate();
  const { setUnread } = useShell();
  const [notifications, setNotifications] = useState<Notifications>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    getNotifications().then((outcome) => {
      if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
      if (outcome.kind !== "ok") return setFailed(true);
      setNotifications(outcome.value);
    });
  }, [navigate]);

  function update(next: Notifications) {
    setNotifications(next);
    setUnread(next.unread);
  }

  async function markRead(id: number) {
    const outcome = await markNotificationRead(id);
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    if (outcome.kind !== "ok" || !notifications) return;
    update({
      unread: notifications.unread - 1,
      items: notifications.items.map((n) => (n.id === id ? { ...n, read: true } : n)),
    });
  }

  async function markAllRead() {
    const outcome = await markAllNotificationsRead();
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    if (outcome.kind !== "ok" || !notifications) return;
    update({ unread: 0, items: notifications.items.map((n) => ({ ...n, read: true })) });
  }

  return (
    <>
      <PageHeading
        eyebrow="ACOMPANHAMENTO"
        title="Avisos"
        description="Ações dos clientes que precisam da sua atenção."
      >
        {!!notifications?.unread && (
          <Button variant="outline" onClick={markAllRead}>
            <CheckCheck />
            Marcar todas como lidas
          </Button>
        )}
      </PageHeading>
      {failed && (
        <Banner title="Não foi possível carregar os avisos." tone="danger">
          Tente novamente em instantes.
        </Banner>
      )}
      {!notifications && !failed && <Loading />}
      {notifications?.items.length === 0 && (
        <Blank
          title="Nenhum aviso por enquanto."
          description="Quando um cliente visualizar, responder ou assinar, o aviso aparece aqui."
        />
      )}
      {notifications && notifications.items.length > 0 && (
        <ul className="surface notice-list" aria-label="Lista de avisos">
          {notifications.items.map((n) => (
            <li key={n.id} className={n.read ? "read" : undefined}>
              <span className="round-icon">
                <Bell size={18} />
              </span>
              <div className="notice-body">
                <strong>
                  {!n.read && <span className="unread-dot" aria-label="Novo" />}
                  {eventTitle(n)}
                </strong>
                <small>
                  {n.projectName} · {n.actorName} · {dateTime(n.createdAt)}
                </small>
              </div>
              <div className="notice-actions">
                {!n.read && (
                  <Button variant="ghost" size="sm" onClick={() => markRead(n.id)}>
                    Marcar como lida
                  </Button>
                )}
                <Button asChild variant="outline" size="sm">
                  <Link
                    to={`/projetos/$id/${eventSection(n.kind)}` as "/projetos/$id/historico"}
                    params={{ id: String(n.projectId) }}
                  >
                    Abrir projeto
                    <ArrowUpRight />
                  </Link>
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
