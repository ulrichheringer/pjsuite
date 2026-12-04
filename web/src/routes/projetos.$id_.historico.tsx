import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { eventTitle, getProjectEvents, type ProjectEvent } from "@/api";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Banner, Blank, Loading, Timeline, PageHeading } from "@/ui";

export const Route = createFileRoute("/projetos/$id_/historico")({ component: HistoryPage });

function HistoryPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [events, setEvents] = useState<ProjectEvent[]>();
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<"all" | "client">("all");

  useEffect(() => {
    getProjectEvents(id).then((outcome) => {
      if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
      if (outcome.kind !== "ok") return setFailed(true);
      setEvents(outcome.value);
    });
  }, [id, navigate]);

  const shown = filter === "client" ? events?.filter((e) => e.actor === "client") : events;

  return (
    <>
      <PageHeading
        eyebrow="ACOMPANHAMENTO"
        title="Histórico do projeto"
        description="Versões, decisões e entregas, com autoria e data."
      />
      {failed && (
        <Banner title="Não foi possível carregar o histórico." tone="danger">
          Tente novamente em instantes.
        </Banner>
      )}
      {!shown && !failed && <Loading />}
      {events?.length === 0 && (
        <Blank
          title="Nenhum evento registrado ainda."
          description="As ações do projeto aparecem aqui conforme acontecem."
        />
      )}
      {shown && events && events.length > 0 && (
        <section className="surface">
          <Tabs
            value={filter}
            onValueChange={(value) => setFilter(value === "client" ? "client" : "all")}
          >
            <TabsList variant="line">
              <TabsTrigger value="all">Tudo</TabsTrigger>
              <TabsTrigger value="client">Ações do cliente</TabsTrigger>
            </TabsList>
          </Tabs>
          {shown.length === 0 ? (
            <Blank
              title="Nenhuma ação do cliente ainda."
              description="Visualizações, pedidos de alteração e decisões do cliente aparecem aqui."
            />
          ) : (
            <Timeline
              events={shown.map((e) => ({
                title: eventTitle(e),
                author: e.actorName,
                at: e.createdAt,
              }))}
            />
          )}
        </section>
      )}
    </>
  );
}
