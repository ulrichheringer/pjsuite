import { Link, createFileRoute } from "@tanstack/react-router";
import { fileSize } from "@/attachments";
import { dateTime } from "@/format";
import { PortalPage, openDelivery } from "@/portal";
import { Banner, Blank, Button, FileRow } from "@/ui";

export const Route = createFileRoute("/p/$token_/entrega")({ component: DeliveryPage });

function DeliveryPage() {
  const { token } = Route.useParams();
  return (
    <PortalPage token={token}>
      {(portal) => (
        <>
          {portal.completedAt && <Banner title="Projeto concluído." tone="success" />}
          <div className="client-project-intro">
            <span className="eyebrow">ENTREGAS</span>
            <h1>Ver entrega</h1>
            <p>{portal.content.project}</p>
          </div>
          {!portal.deliveries?.length && (
            <Blank
              title="Nenhuma entrega publicada."
              description="Quando o profissional publicar uma entrega, ela aparece aqui."
            />
          )}
          {portal.deliveries?.map((delivery) => (
            <section key={delivery.number} className="surface">
              <h2>{delivery.title}</h2>
              <p className="small">
                Entrega {delivery.number} · {dateTime(delivery.publishedAt)}
              </p>
              {delivery.message && <p>{delivery.message}</p>}
              {delivery.files.map((file) => (
                <FileRow
                  key={file.id}
                  name={file.name}
                  meta={fileSize(file.size)}
                  href={`/api/portal/${encodeURIComponent(token)}/deliveries/${delivery.number}/files/${file.id}`}
                />
              ))}
              {delivery.response?.kind === "approve" && (
                <Banner title="Entrega aprovada." tone="success" />
              )}
              {delivery.response?.kind === "adjust" && (
                <Banner title="Ajuste solicitado." tone="warning">
                  {delivery.response.message}
                </Banner>
              )}
              {delivery === openDelivery(portal) && (
                <div className="form-actions">
                  <Button asChild variant="outline">
                    <Link to="/p/$token/ajuste" params={{ token }}>
                      Solicitar ajuste
                    </Link>
                  </Button>
                  <Button asChild>
                    <Link to="/p/$token/aprovar" params={{ token }}>
                      Aprovar
                    </Link>
                  </Button>
                </div>
              )}
            </section>
          ))}
        </>
      )}
    </PortalPage>
  );
}
