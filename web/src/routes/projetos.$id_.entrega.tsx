import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { AlertTriangle, CircleCheck, Clock } from "lucide-react";

import {
  attachmentSizeError,
  deleteDraftFile,
  deliveryPhaseLabels,
  getDeliveries,
  publishDelivery,
  uploadDraftFile,
  type Deliveries,
  type FieldErrors,
  type Outcome,
} from "@/api";
import { fileMeta, precheck } from "@/attachments";
import { Badge, Banner, Button, Field, FileRow, Loading, UploadBox, PageHeading } from "@/ui";

export const Route = createFileRoute("/projetos/$id_/entrega")({ component: DeliveryPage });

function DeliveryPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [deliveries, setDeliveries] = useState<Deliveries>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [published, setPublished] = useState(false);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");

  const refresh = useCallback(async () => {
    const outcome = await getDeliveries(id);
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    if (outcome.kind !== "ok") return setLoadFailed(true);
    setDeliveries(outcome.value);
  }, [id, navigate]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function settle(request: Promise<Outcome>, failure: string) {
    const outcome = await request;
    if (outcome.kind === "unauthorized") {
      await navigate({ to: "/entrar" });
      return false;
    }
    if (outcome.kind === "invalid") setProblem(outcome.errors.file ?? failure);
    else if (outcome.kind === "failed")
      setProblem(outcome.status === 413 ? attachmentSizeError : failure);
    return outcome.kind === "ok";
  }

  async function upload(chosen: File[]) {
    setProblem(undefined);
    setPublished(false);
    for (const file of chosen) {
      const rejection = precheck(file);
      if (rejection) setProblem(rejection);
      else await settle(uploadDraftFile(id, file), `Não foi possível enviar ${file.name}.`);
    }
    await refresh();
  }

  async function remove(fileId: number, name: string) {
    setProblem(undefined);
    await settle(deleteDraftFile(id, fileId), `Não foi possível remover ${name}.`);
    await refresh();
  }

  async function publish(event: FormEvent) {
    event.preventDefault();
    setProblem(undefined);
    setErrors({});
    setPublished(false);
    const outcome = await publishDelivery(id, { title, message });
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    if (outcome.kind === "invalid") return setErrors(outcome.errors);
    if (outcome.kind === "failed") return setProblem("Não foi possível publicar a entrega.");
    setTitle("");
    setMessage("");
    setPublished(true);
    await refresh();
  }

  const files = deliveries?.draft?.files ?? [];
  const latest = deliveries?.published[0];
  const request = latest?.response;
  const revising = deliveries?.phase === "awaiting_adjustment";
  const completed = deliveries?.phase === "completed";
  const approved = request?.kind === "approve";
  const canPublish = !!deliveries && !completed && !approved;
  const day = (at: string | null) => (at ? new Date(at).toLocaleDateString("pt-BR") : "");

  const status = !latest
    ? undefined
    : completed
      ? {
          tone: "success",
          icon: <CircleCheck size={20} />,
          title: "Projeto concluído",
          text: `Concluído em ${day(deliveries!.completedAt)}. O projeto está congelado.`,
          cta: "Ver conclusão",
        }
      : approved
        ? {
            tone: "success",
            icon: <CircleCheck size={20} />,
            title: `Entrega ${latest.number} aprovada`,
            text: `O cliente aprovou em ${day(request.createdAt)}. Conclua para encerrar o projeto.`,
            cta: "Concluir projeto",
          }
        : revising && request
          ? {
              tone: "warning",
              icon: <AlertTriangle size={20} />,
              title: "Pedido de ajuste do cliente",
              text: `${day(request.createdAt)} · ${request.message}`,
            }
          : {
              tone: "info",
              icon: <Clock size={20} />,
              title: `Entrega ${latest.number} aguardando o cliente`,
              text: `Publicada em ${day(latest.publishedAt)}. Você recebe um aviso quando o cliente aprovar ou pedir ajuste.`,
            };

  return (
    <>
      <PageHeading
        title="Entregas"
        description="Publique o material final e acompanhe a resposta do cliente."
      >
        <Badge>{deliveries ? deliveryPhaseLabels[deliveries.phase] : "Em execução"}</Badge>
      </PageHeading>
      {loadFailed && (
        <Banner title="Não foi possível carregar a entrega." tone="danger">
          Tente novamente em instantes.
        </Banner>
      )}
      {problem && <Banner title={problem} tone="danger" />}
      {errors.files && <Banner title={errors.files} tone="danger" />}
      {published && <Banner title="Entrega publicada." tone="success" />}
      {!deliveries && !loadFailed && <Loading />}
      {status && (
        <section className="next-action" data-tone={status.tone} aria-label={status.title}>
          <span className="next-action-icon">{status.icon}</span>
          <div>
            <h2>{status.title}</h2>
            <p>{status.text}</p>
          </div>
          {status.cta && (
            <Button asChild>
              <Link to="/projetos/$id/conclusao" params={{ id }}>
                {status.cta}
              </Link>
            </Button>
          )}
        </section>
      )}
      {deliveries && (
        <div className="page-split">
          {canPublish ? (
            <form className="form-surface" onSubmit={publish}>
              <h2 className="surface-title">
                {revising ? "Publicar revisão" : "Publicar entrega"}
              </h2>
              <Field
                label="Título"
                required
                value={title}
                error={errors.title}
                onChange={setTitle}
              />
              <Field
                label="Mensagem"
                area
                value={message}
                error={errors.message}
                onChange={setMessage}
              />
              <UploadBox onFiles={upload} />
              {files.map((file) => (
                <FileRow
                  key={file.id}
                  name={file.name}
                  meta={fileMeta(file)}
                  onRemove={() => remove(file.id, file.name)}
                />
              ))}
              <Banner title="O cliente verá a entrega pelo link do projeto.">
                Depois de publicada, a entrega não pode ser alterada.
              </Banner>
              <div className="form-actions">
                <Button type="submit">{revising ? "Publicar revisão" : "Publicar entrega"}</Button>
              </div>
            </form>
          ) : (
            latest && (
              <section className="form-surface">
                <h2 className="surface-title">{`Entrega ${latest.number} · ${latest.title}`}</h2>
                {latest.message && <p>{latest.message}</p>}
                {latest.files.map((file) => (
                  <FileRow key={file.id} name={file.name} meta={fileMeta(file)} />
                ))}
              </section>
            )
          )}
          <aside className="page-aside">
            <section className="aside-card" aria-labelledby="history-title">
              <h2 id="history-title">Entregas publicadas</h2>
              {deliveries.published.length === 0 ? (
                <p>
                  Nenhuma entrega publicada ainda. A primeira aparece aqui assim que você publicar.
                </p>
              ) : (
                <ol className="aside-activity">
                  {deliveries.published.map((delivery) => (
                    <li key={delivery.number} data-tone={responseTone(delivery.response)}>
                      <strong>Entrega {delivery.number}</strong>
                      <span>{delivery.title}</span>
                      <small>
                        {responseLabel(delivery.response)} · {day(delivery.publishedAt)}
                      </small>
                      {canPublish &&
                        delivery.files.map((file) => <small key={file.id}>{file.name}</small>)}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </aside>
        </div>
      )}
    </>
  );
}

type Response = Deliveries["published"][number]["response"];

const responseLabel = (response: Response) =>
  !response ? "Aguardando cliente" : response.kind === "approve" ? "Aprovada" : "Ajuste pedido";

const responseTone = (response: Response) =>
  !response ? undefined : response.kind === "approve" ? "success" : "warning";
