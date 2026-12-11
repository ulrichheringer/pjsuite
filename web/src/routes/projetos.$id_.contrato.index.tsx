import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Check, Circle } from "lucide-react";
import { finalizeContract, getClientView, getProject, listVersions, type ClientView } from "@/api";
import { ContractPaper } from "@/contract-paper";
import { Banner, Button, Loading, PageHeading } from "@/ui";

export const Route = createFileRoute("/projetos/$id_/contrato/")({ component: ContractPage });

function checklist(view: ClientView) {
  return [
    { label: "Cliente identificado", done: view.client.name !== "" },
    { label: "Escopo preenchido", done: Boolean(view.scope?.scope) },
    { label: "Prazos definidos", done: (view.stages?.length ?? 0) > 0 },
    { label: "Preço e condições", done: (view.price?.priceCents ?? 0) > 0 },
  ];
}

function ContractPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [view, setView] = useState<ClientView>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [problem, setProblem] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    Promise.all([getProject(id), getClientView(id)]).then(async ([project, preview]) => {
      if (project.kind === "unauthorized" || preview.kind === "unauthorized") {
        return navigate({ to: "/entrar" });
      }
      if (project.kind !== "ok" || preview.kind !== "ok") return setLoadFailed(true);
      if (project.value.status !== "draft") {
        const versions = await listVersions(id);
        const latest = versions.kind === "ok" ? (versions.value.versions[0]?.number ?? 1) : 1;
        return navigate({
          to: "/projetos/$id/contrato/$version",
          params: { id, version: String(latest) },
          replace: true,
        });
      }
      setView(preview.value);
    });
  }, [id, navigate]);

  if (!view) {
    return (
      <>
        {loadFailed ? (
          <Banner title="Não foi possível carregar o contrato." tone="danger">
            Tente novamente em instantes.
          </Banner>
        ) : (
          <Loading />
        )}
      </>
    );
  }

  async function finalize() {
    setPending(true);
    const outcome = await finalizeContract(id);
    setPending(false);
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    if (outcome.kind !== "ok") return setProblem(true);
    return navigate({
      to: "/projetos/$id/contrato/$version",
      params: { id, version: String(outcome.value.number) },
    });
  }

  return (
    <>
      <PageHeading
        eyebrow="CONTRATO · RASCUNHO"
        title="Tudo combinado, por escrito."
        description={`Versão 1 · ${view.professional.name} · ${view.client.name}`}
      />
      {problem && (
        <Banner title="Não foi possível finalizar o projeto." tone="danger">
          Nada foi alterado. Tente novamente.
        </Banner>
      )}
      <Banner title="Confira antes de finalizar.">
        A versão final preserva escopo, valor e condições. Alterações posteriores geram uma nova
        versão.
      </Banner>
      <div className="page-split">
        <ContractPaper view={view} version={1} />
        <aside className="page-aside">
          <section className="aside-card" aria-labelledby="check-title">
            <h2 id="check-title">Conferência final</h2>
            <ol className="aside-steps">
              {checklist(view).map(({ label, done }) => (
                <li key={label} data-state={done ? "done" : undefined}>
                  <span>{done ? <Check size={14} /> : <Circle size={10} />}</span>
                  <div>
                    <strong>{label}</strong>
                  </div>
                </li>
              ))}
            </ol>
            <Button disabled={pending} onClick={finalize}>
              {pending ? "Finalizando…" : "Finalizar projeto"}
              <ArrowRight />
            </Button>
          </section>
          <p className="aside-note">
            Texto demonstrativo. O conteúdo contratual definitivo será definido na implementação.
          </p>
        </aside>
      </div>
    </>
  );
}
