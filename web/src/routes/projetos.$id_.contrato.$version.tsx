import { useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Check, Download } from "lucide-react";
import { getContract, listVersions, type Contract } from "@/api";
import { ContractPaper } from "@/contract-paper";
import { dateTime } from "@/format";
import { Banner, Button, Loading, PageHeading } from "@/ui";

export const Route = createFileRoute("/projetos/$id_/contrato/$version")({
  component: ContractPdfPage,
});

type Versions = {
  list: { number: number; note: string; createdAt: string }[];
  signature: { name: string; version: number } | null;
};

function ContractPdfPage() {
  const { id, version } = Route.useParams();
  const navigate = useNavigate();
  const [contract, setContract] = useState<Contract>();
  const [versions, setVersions] = useState<Versions>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    Promise.all([getContract(id, Number(version)), listVersions(id)]).then(([outcome, list]) => {
      if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
      if (list.kind === "ok")
        setVersions({ list: list.value.versions, signature: list.value.signature });
      if (outcome.kind === "ok") return setContract(outcome.value);
      setFailed(true);
    });
  }, [id, version, navigate]);

  if (!contract) {
    return failed ? (
      <Banner title="Não foi possível abrir o contrato." tone="danger">
        Confira se esta versão existe e tente novamente.
      </Banner>
    ) : (
      <Loading />
    );
  }

  const latest = versions?.list[0]?.number ?? contract.number;
  const signed = versions?.signature?.version === contract.number;
  const status = signed
    ? `Assinada por ${versions!.signature!.name}`
    : contract.number < latest
      ? `Substituída pela versão ${latest}`
      : "Aguardando assinatura";

  return (
    <>
      <PageHeading
        eyebrow={`CONTRATO · VERSÃO ${contract.number}`}
        title="Contrato do projeto"
        description={`${contract.content.professional.name} · ${contract.content.client.name}`}
      />
      <div className="page-split">
        <ContractPaper view={contract.content} version={contract.number} />
        <aside className="page-aside">
          <section className="aside-card" aria-labelledby="version-title">
            <h2 id="version-title">Esta versão</h2>
            <dl className="aside-facts">
              <div>
                <dt>Status</dt>
                <dd data-tone={signed ? "success" : undefined}>{status}</dd>
              </div>
              <div>
                <dt>Gerada em</dt>
                <dd>{dateTime(contract.createdAt)}</dd>
              </div>
              <div>
                <dt>Código</dt>
                <dd className="mono">{contract.hash.slice(0, 12)}</dd>
              </div>
            </dl>
            <div className="aside-buttons">
              <Button variant="outline" onClick={() => window.print()}>
                <Download />
                Imprimir / salvar PDF
              </Button>
              {!signed && contract.number === latest && (
                <Button asChild>
                  <Link to="/projetos/$id/compartilhar" params={{ id }}>
                    Enviar ao cliente
                    <ArrowRight />
                  </Link>
                </Button>
              )}
            </div>
          </section>
          {versions && versions.list.length > 0 && (
            <nav className="aside-card" aria-label="Versões do contrato">
              <h2>Versões</h2>
              <ol className="section-nav">
                {versions.list.map((item) => (
                  <li key={item.number}>
                    <Link
                      to="/projetos/$id/contrato/$version"
                      params={{ id, version: String(item.number) }}
                      data-active={item.number === contract.number}
                    >
                      <span data-done={versions.signature?.version === item.number}>
                        {versions.signature?.version === item.number ? (
                          <Check size={12} />
                        ) : (
                          item.number
                        )}
                      </span>
                      Versão {item.number}
                      <small>{dateTime(item.createdAt).split(",")[0]}</small>
                    </Link>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          <p className="aside-note">
            Versões geradas são imutáveis. Qualquer ajuste cria uma nova versão e preserva esta.
          </p>
        </aside>
      </div>
    </>
  );
}
