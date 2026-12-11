import { useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Check, Copy, ExternalLink, Link2, RefreshCw } from "lucide-react";
import {
  createShare,
  getProject,
  getShare,
  regenerateShare,
  type Outcome,
  type Project,
  type Share,
} from "@/api";
import { Banner, Button, Field, Loading, Timeline, PageHeading } from "@/ui";

export const Route = createFileRoute("/projetos/$id_/compartilhar")({ component: SharePage });

const requestTitles = { change: "Pedido de alteração", refuse: "Motivo da recusa" };

const clientSteps = [
  { title: "Abre a proposta", text: "Escopo, etapas, valor e anexos que você liberou." },
  { title: "Responde", text: "Pede alteração, recusa ou segue para assinar." },
  { title: "Assina o contrato", text: "Nome e e-mail confirmam a versão exata." },
  { title: "Acompanha e aprova", text: "Vê o andamento e aprova cada entrega." },
];

function reachedStep(status: Project["status"], viewed: boolean) {
  if (status === "signed") return 3;
  if (["changes_requested", "refused"].includes(status)) return 2;
  return viewed ? 1 : 0;
}

function SharePage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState<Project>();
  const [share, setShare] = useState<Share | null>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [problem, setProblem] = useState(false);
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    Promise.all([getProject(id), getShare(id)]).then(([current, link]) => {
      if (current.kind === "unauthorized" || link.kind === "unauthorized") {
        return navigate({ to: "/entrar" });
      }
      if (
        current.kind !== "ok" ||
        (link.kind !== "ok" && !(link.kind === "failed" && link.status === 404))
      ) {
        return setLoadFailed(true);
      }
      setProject(current.value);
      setShare(link.kind === "ok" ? link.value : null);
    });
  }, [id, navigate]);

  if (!project || share === undefined) {
    return (
      <>
        {loadFailed ? (
          <Banner title="Não foi possível carregar o link." tone="danger">
            Tente novamente em instantes.
          </Banner>
        ) : (
          <Loading />
        )}
      </>
    );
  }

  async function generate(action: (projectId: string) => Promise<Outcome<Share>>) {
    setPending(true);
    setProblem(false);
    const outcome = await action(id);
    setPending(false);
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    if (outcome.kind !== "ok") return setProblem(true);
    setCopied("idle");
    setShare(outcome.value);
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("done");
    } catch {
      setCopied("failed");
    }
  }

  const url = share ? `${window.location.origin}${share.url}` : "";

  return (
    <>
      <PageHeading
        title="Compartilhar com o cliente"
        description="Um link seguro para o cliente revisar, assinar e acompanhar, sem criar conta."
      />
      {problem && (
        <Banner title="Não foi possível gerar o link." tone="danger">
          Nada foi alterado. Tente novamente.
        </Banner>
      )}
      <div className="page-split">
        <div className="main-column">
          {project.status === "draft" ? (
            <Banner title="Finalize o contrato antes de compartilhar." tone="warning">
              <Link to="/projetos/$id/contrato" params={{ id }}>
                Ir para o contrato
              </Link>
            </Banner>
          ) : share ? (
            <section className="surface share-card">
              <div className="share-link-row">
                <Field key={url} label="Link de revisão" value={url} />
                <Button onClick={() => copy(url)}>
                  <Copy />
                  Copiar link
                </Button>
              </div>
              <p className="small">
                Envie o link pelo seu canal. O link antigo deixa de funcionar ao gerar um novo.
              </p>
              {project.status === "signed" && <Banner title="Contrato assinado." tone="success" />}
              {copied === "done" && <Banner title="Link copiado." tone="success" />}
              {copied === "failed" && (
                <Banner title="Não foi possível copiar o link." tone="danger">
                  Copie o link do campo acima.
                </Banner>
              )}
              {share.request && (
                <Banner title={requestTitles[share.request.kind]} tone="warning">
                  {share.request.message}
                </Banner>
              )}
              {share.viewedAt && (
                <Timeline
                  events={[
                    { title: "Visto pelo cliente", author: project.clientName, at: share.viewedAt },
                  ]}
                />
              )}
              <div className="share-actions">
                {project.status === "changes_requested" && (
                  <Button asChild>
                    <Link to="/projetos/$id/revisao" params={{ id }}>
                      Ajustar e reenviar
                    </Link>
                  </Button>
                )}
                <Button asChild variant="outline">
                  <a href={url} target="_blank" rel="noreferrer">
                    <ExternalLink />
                    Ver como o cliente
                  </a>
                </Button>
                {project.status !== "signed" && (
                  <Button
                    variant="outline"
                    disabled={pending}
                    onClick={() => generate(regenerateShare)}
                  >
                    <RefreshCw />
                    Gerar novo link
                  </Button>
                )}
                <Button asChild variant="ghost">
                  <Link to="/projetos/$id/historico" params={{ id }}>
                    Ver histórico do projeto
                  </Link>
                </Button>
              </div>
            </section>
          ) : (
            <section className="surface share-empty">
              <span className="round-icon">
                <Link2 size={22} />
              </span>
              <h2>Pronto para enviar.</h2>
              <p>Gere um link único para o cliente revisar a proposta e assinar o contrato.</p>
              <Button disabled={pending} onClick={() => generate(createShare)}>
                Gerar link
              </Button>
            </section>
          )}
        </div>
        <aside className="page-aside">
          <section className="aside-card" aria-labelledby="client-steps-title">
            <h2 id="client-steps-title">Pelo link, o cliente</h2>
            <ol className="aside-steps">
              {clientSteps.map((step, i) => {
                const state =
                  i < reachedStep(project.status, !!share?.viewedAt) ? "done" : undefined;
                return (
                  <li key={step.title} data-state={state}>
                    <span>{state ? <Check size={14} /> : i + 1}</span>
                    <div>
                      <strong>{step.title}</strong>
                      <small>{step.text}</small>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
          <p className="aside-note">
            Sem conta e sem senha. Notas internas e tarefas nunca aparecem para o cliente.
          </p>
        </aside>
      </div>
    </>
  );
}
