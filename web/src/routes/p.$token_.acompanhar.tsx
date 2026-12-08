import { Link, createFileRoute } from "@tanstack/react-router";
import { Check, FileText, History, PackageOpen } from "lucide-react";
import { stageStatusLabels } from "@/api";
import { PortalPage } from "@/portal";
import { Badge, Blank, Button } from "@/ui";

export const Route = createFileRoute("/p/$token_/acompanhar")({ component: ProgressPage });

function ProgressPage() {
  const { token } = Route.useParams();
  return (
    <PortalPage token={token}>
      {(portal) => {
        const done = portal.progress?.filter((stage) => stage.status === "done").length ?? 0;
        const total = portal.progress?.length ?? 0;
        return (
          <>
            <div className="client-project-intro">
              <span className="eyebrow">ANDAMENTO</span>
              <h1>Acompanhar projeto</h1>
              <p>{portal.content.project}</p>
            </div>
            <div className="client-content-grid">
              <section className="surface">
                {total ? (
                  <>
                    <div className="exec-progress flat">
                      <div>
                        <strong>
                          {done} de {total} etapas concluídas
                        </strong>
                        <span>{Math.round((done / total) * 100)}%</span>
                      </div>
                      <span className="exec-progress-bar">
                        <span style={{ width: `${(done / total) * 100}%` }} />
                      </span>
                    </div>
                    <ul className="phase-list client-phases progress-list" aria-label="Etapas">
                      {portal.progress?.map((stage, i) => (
                        <li key={stage.name}>
                          <span className={`phase-number ${stage.status === "done" ? "done" : ""}`}>
                            {stage.status === "done" ? (
                              <Check size={14} />
                            ) : (
                              String(i + 1).padStart(2, "0")
                            )}
                          </span>
                          <div>
                            <strong>{stage.name}</strong>
                          </div>
                          <Badge>{stageStatusLabels[stage.status]}</Badge>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <Blank
                    title="Nenhuma etapa para acompanhar."
                    description="As etapas visíveis aparecem aqui conforme o trabalho avança."
                  />
                )}
              </section>
              <aside className="surface client-decision">
                <span className="eyebrow">ATALHOS</span>
                {portal.deliveries?.length ? (
                  <Button asChild className="full">
                    <Link to="/p/$token/entrega" params={{ token }}>
                      <PackageOpen />
                      Ver entrega
                    </Link>
                  </Button>
                ) : (
                  <p className="small">As entregas aparecem aqui assim que forem publicadas.</p>
                )}
                <Button asChild variant="outline" className="full">
                  <Link to="/p/$token/historico" params={{ token }}>
                    <History />
                    Ver histórico
                  </Link>
                </Button>
                <Button asChild variant="ghost" className="full">
                  <Link to="/p/$token" params={{ token }}>
                    <FileText />
                    Voltar ao contrato
                  </Link>
                </Button>
              </aside>
            </div>
          </>
        );
      }}
    </PortalPage>
  );
}
