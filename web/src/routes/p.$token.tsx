import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, FileSignature, MessageSquare, PackageOpen, ShieldCheck } from "lucide-react";
import { ClientPreview } from "@/client-preview";
import { PortalPage, ReceiptCard, openDelivery } from "@/portal";
import { Banner, Button } from "@/ui";

export const Route = createFileRoute("/p/$token")({ component: ReviewPage });

function ReviewPage() {
  const { token } = Route.useParams();
  return (
    <PortalPage token={token}>
      {(portal) => {
        const pending = openDelivery(portal);
        return (
          <div className="client-content-grid">
            <div className="client-preview-body">
              <ClientPreview view={portal.content} brand={false} />
            </div>
            <aside className="surface client-decision">
              {portal.signature && pending ? (
                <>
                  <span className="eyebrow">ENTREGA {pending.number}</span>
                  <h2>Sua entrega está pronta.</h2>
                  <p>{pending.title}. Confira os arquivos e aprove ou peça um ajuste.</p>
                  <Button asChild className="full">
                    <Link to="/p/$token/entrega" params={{ token }}>
                      <PackageOpen />
                      Ver entrega
                    </Link>
                  </Button>
                  <Button variant="outline" asChild className="full">
                    <Link to="/p/$token/acompanhar" params={{ token }}>
                      Acompanhar projeto
                    </Link>
                  </Button>
                </>
              ) : portal.signature && portal.completedAt ? (
                <>
                  <span className="eyebrow">PROJETO CONCLUÍDO</span>
                  <h2>Tudo entregue.</h2>
                  <p>O projeto foi encerrado. Contrato, entregas e decisões continuam aqui.</p>
                  <Button variant="outline" asChild className="full">
                    <Link to="/p/$token/historico" params={{ token }}>
                      Ver histórico
                    </Link>
                  </Button>
                </>
              ) : portal.signature ? (
                <>
                  <span className="eyebrow">CONTRATO ASSINADO</span>
                  <h2>Tudo certo por aqui.</h2>
                  <ReceiptCard receipt={portal.signature} />
                  <Button asChild className="full">
                    <Link to="/p/$token/acompanhar" params={{ token }}>
                      Acompanhar projeto
                      <ArrowRight />
                    </Link>
                  </Button>
                </>
              ) : portal.status === "refused" ? (
                <Banner title="Você recusou este projeto." />
              ) : (
                <>
                  <span className="eyebrow">VERSÃO {portal.version}</span>
                  <h2>Está tudo como combinado?</h2>
                  <p>Revise a proposta e o contrato. Se algo precisar mudar, é só pedir.</p>
                  <Button asChild className="full">
                    <Link to="/p/$token/assinar" params={{ token }}>
                      <FileSignature />
                      Revisar e assinar
                    </Link>
                  </Button>
                  <Button variant="outline" asChild className="full">
                    <Link to="/p/$token/alteracao" params={{ token }}>
                      <MessageSquare />
                      Solicitar alteração
                    </Link>
                  </Button>
                  <Button variant="ghost" asChild className="full danger-text">
                    <Link to="/p/$token/recusar" params={{ token }}>
                      Recusar
                    </Link>
                  </Button>
                  <small>
                    <ShieldCheck size={14} />
                    Nada é assinado sem a sua confirmação.
                  </small>
                </>
              )}
            </aside>
          </div>
        );
      }}
    </PortalPage>
  );
}
