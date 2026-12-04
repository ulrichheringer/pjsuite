import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, FileSignature, MessageSquare, ShieldCheck } from "lucide-react";
import { ClientPreview } from "@/client-preview";
import { PortalPage, ReceiptCard } from "@/portal";
import { Banner, Button } from "@/ui";

export const Route = createFileRoute("/p/$token")({ component: ReviewPage });

function ReviewPage() {
  const { token } = Route.useParams();
  return (
    <PortalPage token={token}>
      {(portal) => (
        <div className="client-content-grid">
          <div className="client-preview-body">
            <ClientPreview view={portal.content} brand={false} />
          </div>
          <aside className="surface client-decision">
            {portal.signature ? (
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
      )}
    </PortalPage>
  );
}
