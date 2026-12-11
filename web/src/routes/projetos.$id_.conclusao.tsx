import { useCallback, useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Check, Lock } from "lucide-react";
import { fileMeta } from "@/attachments";
import { completeProject, deliveryPhaseLabels, getDeliveries, type Deliveries } from "@/api";
import { Badge, Banner, Blank, Button, FileRow, Loading, PageHeading } from "@/ui";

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
  const completed = deliveries?.phase === "completed";
  const day = (at: string) => new Date(at).toLocaleDateString("pt-BR");

  return (
    <>
      <PageHeading
        back={
          <Link to="/projetos/$id/entrega" params={{ id }} className="back-link">
            <ArrowLeft size={16} />
            Voltar às entregas
          </Link>
        }
        title="Concluir projeto"
        description="Encerre o projeto depois que o cliente aprovar a entrega final."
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
      {completed && (
        <Banner title="Projeto concluído." tone="success">
          {deliveries.completedAt
            ? `Encerrado em ${day(deliveries.completedAt)}. Tudo fica preservado no histórico.`
            : "Tudo fica preservado no histórico."}
        </Banner>
      )}
      {deliveries && !approval && (
        <Blank
          title="Aguardando a aprovação do cliente."
          description="O projeto só pode ser concluído depois que o cliente aprovar a última entrega."
        />
      )}
      {latest && approval && (
        <div className="page-split">
          <section className="form-surface" aria-labelledby="approved-title">
            <h2 className="surface-title" id="approved-title">
              {`Entrega ${latest.number} · ${latest.title}`}
            </h2>
            <p>Aprovada pelo cliente em {day(approval.createdAt)}.</p>
            {approval.message && <blockquote className="quote">{approval.message}</blockquote>}
            {latest.files.map((file) => (
              <FileRow key={file.id} name={file.name} meta={fileMeta(file)} />
            ))}
            {!completed && (
              <div className="form-actions">
                <Button onClick={complete} disabled={pending}>
                  {pending ? "Concluindo…" : "Concluir projeto"}
                </Button>
              </div>
            )}
          </section>
          <aside className="page-aside">
            <section className="aside-card" aria-labelledby="after-title">
              <h2 id="after-title">{completed ? "O que mudou" : "Ao concluir"}</h2>
              <ol className="aside-steps">
                {[
                  ["Projeto congelado", "Nada mais pode ser editado ou reaberto."],
                  ["Cliente avisado", "O link mostra o projeto como concluído."],
                  ["Histórico preservado", "Contrato, entregas e respostas ficam guardados."],
                ].map(([title, text]) => (
                  <li key={title} data-state={completed ? "done" : undefined}>
                    <span>{completed ? <Check size={14} /> : <Lock size={12} />}</span>
                    <div>
                      <strong>{title}</strong>
                      <small>{text}</small>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          </aside>
        </div>
      )}
    </>
  );
}
