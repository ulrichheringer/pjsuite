import { useCallback, useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { completeProject, deliveryPhaseLabels, getDeliveries, type Deliveries } from "@/api";
import { Badge, Banner, Blank, Button, Loading, PageHeading } from "@/ui";

export const Route = createFileRoute("/projetos/$id_/conclusao")({ component: CompletionPage });

function CompletionPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [deliveries, setDeliveries] = useState<Deliveries>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);

  const refresh = useCallback(async () => {
    const outcome = await getDeliveries(id);
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    if (outcome.kind !== "ok") return setLoadFailed(true);
    setDeliveries(outcome.value);
  }, [id, navigate]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function complete() {
    setPending(true);
    setFailed(false);
    const outcome = await completeProject(id);
    setPending(false);
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    if (outcome.kind !== "ok") return setFailed(true);
    await refresh();
  }

  const latest = deliveries?.published[0];
  const approval = latest?.response?.kind === "approve" ? latest.response : undefined;

  return (
    <>
      <PageHeading
        back={
          <Link to="/projetos/$id/entrega" params={{ id }} className="back-link">
            <ArrowLeft size={16} />
            Voltar à entrega
          </Link>
        }
        eyebrow="ACOMPANHAMENTO"
        title="Concluir projeto"
      >
        {deliveries && <Badge>{deliveryPhaseLabels[deliveries.phase]}</Badge>}
      </PageHeading>
      {loadFailed && (
        <Banner title="Não foi possível carregar a conclusão." tone="danger">
          Tente novamente em instantes.
        </Banner>
      )}
      {failed && (
        <Banner title="Não foi possível concluir o projeto." tone="danger">
          Confirme que a última entrega está aprovada e tente novamente.
        </Banner>
      )}
      {!deliveries && !loadFailed && <Loading />}
      {deliveries?.phase === "completed" && <Banner title="Projeto concluído." tone="success" />}
      {deliveries && !approval && (
        <Blank
          title="Aguardando a aprovação do cliente."
          description="O projeto só pode ser concluído depois que o cliente aprovar a última entrega."
        />
      )}
      {latest && approval && (
        <section className="surface">
          <h2>{`Entrega ${latest.number} · ${latest.title}`}</h2>
          <p>Aprovada em {new Date(approval.createdAt).toLocaleDateString("pt-BR")}</p>
          {deliveries?.phase !== "completed" && (
            <>
              <Banner title="A conclusão é definitiva.">
                Depois de concluído, o projeto fica congelado e não pode ser reaberto.
              </Banner>
              <div className="form-actions">
                <Button onClick={complete} disabled={pending}>
                  Concluir projeto
                </Button>
              </div>
            </>
          )}
        </section>
      )}
    </>
  );
}
