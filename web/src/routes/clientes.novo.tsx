import { useState, type FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Link2, Lock, UserRound } from "lucide-react";
import { createClient, type FieldErrors } from "@/api";
import { ClientFields, emptyClient } from "@/client-fields";
import { Banner, Button, PageHeading } from "@/ui";

export const Route = createFileRoute("/clientes/novo")({ component: NewClientPage });

function NewClientPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState(emptyClient);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    const outcome = await createClient(form);
    setPending(false);
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    if (outcome.kind === "ok") return navigate({ to: "/clientes" });
    setErrors(outcome.kind === "invalid" ? outcome.errors : {});
    setFailed(outcome.kind === "failed");
  }

  return (
    <>
      <PageHeading
        back={
          <Link to="/clientes" className="back-link">
            <ArrowLeft size={16} />
            Voltar para clientes
          </Link>
        }
        eyebrow="CLIENTES"
        title="Novo cliente"
        description="Cadastre os dados para identificar o cliente nos projetos."
      />
      {failed && (
        <Banner title="Não foi possível concluir." tone="danger">
          Seus dados foram mantidos. Confira os campos e tente novamente.
        </Banner>
      )}
      <div className="page-split">
        <form className="form-surface" onSubmit={submit} noValidate>
          <ClientFields value={form} errors={errors} onChange={setForm} />
          <div className="form-actions">
            <Button variant="outline" asChild>
              <Link to="/clientes">Cancelar</Link>
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Salvando…" : "Criar cliente"}
            </Button>
          </div>
        </form>
        <aside className="page-aside">
          <section className="aside-card" aria-labelledby="client-help">
            <h2 id="client-help">Bom saber</h2>
            <ol className="aside-steps">
              <li>
                <span>
                  <UserRound size={14} />
                </span>
                <div>
                  <strong>Só o nome é obrigatório</strong>
                  <small>E-mail e telefone ajudam a enviar o link e a combinar detalhes.</small>
                </div>
              </li>
              <li>
                <span>
                  <Link2 size={14} />
                </span>
                <div>
                  <strong>Sem conta para o cliente</strong>
                  <small>Ele acessa tudo por um link seguro, sem senha.</small>
                </div>
              </li>
              <li>
                <span>
                  <Lock size={14} />
                </span>
                <div>
                  <strong>Observações são suas</strong>
                  <small>Notas internas nunca aparecem para o cliente.</small>
                </div>
              </li>
            </ol>
          </section>
        </aside>
      </div>
    </>
  );
}
