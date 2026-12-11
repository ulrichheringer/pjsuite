import { useEffect, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { getPortal, type Portal, type Receipt } from "@/api";
import { dateTime } from "@/format";
import { Banner, Blank, Journey, Loading, Logo } from "@/ui";
import { portalJourney } from "@/journey";

export function ActionLayout({
  portal,
  next,
  children,
}: {
  portal: Portal;
  next: string;
  children: ReactNode;
}) {
  return (
    <div className="page-split">
      <div className="main-column">{children}</div>
      <aside className="page-aside">
        <section className="aside-card" aria-labelledby="about-title">
          <h2 id="about-title">Sobre este projeto</h2>
          <dl className="aside-facts">
            <div>
              <dt>Projeto</dt>
              <dd>{portal.content.project}</dd>
            </div>
            <div>
              <dt>Profissional</dt>
              <dd>{portal.content.professional.name}</dd>
            </div>
            <div>
              <dt>Versão</dt>
              <dd>{portal.version}</dd>
            </div>
          </dl>
        </section>
        <section className="aside-card" aria-labelledby="next-title">
          <h2 id="next-title">Depois de enviar</h2>
          <p>{next}</p>
        </section>
      </aside>
    </div>
  );
}

export function openDelivery(portal: Portal) {
  const latest = portal.deliveries?.[0];
  return latest && !latest.response && !portal.completedAt ? latest : undefined;
}

type PortalState =
  | { kind: "loading" }
  | { kind: "invalid" }
  | { kind: "failed" }
  | { kind: "ok"; portal: Portal };

export function PortalPage({
  token,
  children,
}: {
  token: string;
  children: (portal: Portal) => ReactNode;
}) {
  const [state, setState] = useState<PortalState>({ kind: "loading" });

  useEffect(() => {
    getPortal(token).then((outcome) => {
      if (outcome.kind === "ok") return setState({ kind: "ok", portal: outcome.value });
      setState({
        kind: outcome.kind === "failed" && outcome.status === 404 ? "invalid" : "failed",
      });
    });
  }, [token]);

  const path = useRouterState({ select: (st) => st.location.pathname });
  const portal = state.kind === "ok" ? state.portal : undefined;
  const signed = !!portal?.signature;
  const home = signed ? "/p/$token/acompanhar" : "/p/$token";
  const section = path.split("/")[3] ?? "";
  const atHome = ["", "acompanhar", "historico"].includes(section);

  return (
    <div className="product client-product">
      <header className="client-header">
        <div className="client-brand">
          {portal ? (
            <>
              <strong>
                {portal.content.professional.company || portal.content.professional.name}
              </strong>
              <small>
                <ShieldCheck size={14} />
                Link seguro do seu projeto
              </small>
            </>
          ) : (
            <Logo />
          )}
        </div>
        {portal && (
          <nav aria-label="Seções do projeto" className="client-nav">
            <Link to="/p/$token" params={{ token }} activeOptions={{ exact: true }}>
              Proposta
            </Link>
            {signed && (
              <Link to="/p/$token/acompanhar" params={{ token }}>
                Andamento
              </Link>
            )}
            <Link to="/p/$token/historico" params={{ token }}>
              Histórico
            </Link>
          </nav>
        )}
      </header>
      <main className="client-main">
        {portal && !atHome && (
          <Link to={home} params={{ token }} className="back-link">
            <ArrowLeft size={16} />
            Voltar ao projeto
          </Link>
        )}
        {portal && (
          <Journey label="Etapa do projeto" steps={portalJourney(portal, section === "assinar")} />
        )}
        {state.kind === "loading" && <Loading />}
        {state.kind === "invalid" && (
          <Blank
            title="Link inválido"
            description="Este link não está disponível. Peça um novo link a quem enviou o projeto."
          />
        )}
        {state.kind === "failed" && (
          <Banner title="Não foi possível abrir o projeto." tone="danger">
            Tente novamente em instantes.
          </Banner>
        )}
        {portal && children(portal)}
      </main>
      <footer className="client-footer">
        <span>Seu projeto. Seus combinados. Tudo aqui.</span>
        {portal?.branding && (
          <a href="/" className="client-footer-brand">
            Feito com <Logo />
          </a>
        )}
      </footer>
    </div>
  );
}

export function ReceiptCard({ receipt }: { receipt: Receipt }) {
  return (
    <section className="surface receipt-card">
      <h2>Recibo demonstrativo</h2>
      <dl>
        <div>
          <dt>Assinado por</dt>
          <dd>
            {receipt.name} · {receipt.email}
          </dd>
        </div>
        <div>
          <dt>Versão</dt>
          <dd>
            {receipt.version} · {dateTime(receipt.signedAt)}
          </dd>
        </div>
        <div>
          <dt>Código da versão</dt>
          <dd className="receipt-hash">{receipt.hash}</dd>
        </div>
      </dl>
      <p className="small">Recibo demonstrativo, sem validade de assinatura certificada.</p>
    </section>
  );
}
