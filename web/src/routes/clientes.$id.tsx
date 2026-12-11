import { useEffect, useState, type FormEvent } from "react";
import { Link, createFileRoute, useBlocker, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Folder, Mail, MessageCircle, Plus } from "lucide-react";
import {
  getClient,
  listProjects,
  projectStatusLabels,
  updateClient,
  type ClientInput,
  type FieldErrors,
  type Project,
} from "@/api";
import { ClientFields } from "@/client-fields";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { nextStep } from "@/journey";
import { Badge, Banner, Button, Loading, PageHeading } from "@/ui";

const stageLabels = {
  recent: "Contato recente",
  proposal: "Proposta enviada",
  active: "Projeto ativo",
};

export const Route = createFileRoute("/clientes/$id")({ component: EditClientPage });

function EditClientPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [saved, setSaved] = useState<ClientInput>();
  const [form, setForm] = useState<ClientInput>();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failed, setFailed] = useState(false);
  const [archived, setArchived] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [pending, setPending] = useState(false);
  const [stage, setStage] = useState<keyof typeof stageLabels>("recent");
  const [projects, setProjects] = useState<Project[]>([]);

  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const blocker = useBlocker({
    shouldBlockFn: () => dirty,
    enableBeforeUnload: () => dirty,
    withResolver: true,
  });

  useEffect(() => {
    getClient(id).then((outcome) => {
      if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
      if (outcome.kind !== "ok") return setFailed(true);
      const { name, email, phone, company, notes } = outcome.value;
      const input = { name, email, phone, company, notes };
      setArchived(outcome.value.archived);
      setStage(outcome.value.stage);
      setSaved(input);
      setForm(input);
    });
    listProjects().then((outcome) => {
      if (outcome.kind === "ok")
        setProjects(outcome.value.filter((p) => String(p.clientId) === id));
    });
  }, [id, navigate]);

  if (!form) {
    return (
      <>
        {failed ? (
          <Banner title="Não foi possível carregar o cliente." tone="danger">
            Tente novamente em instantes.
          </Banner>
        ) : (
          <Loading />
        )}
      </>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setPending(true);
    const outcome = await updateClient(id, form);
    setPending(false);
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    setErrors(outcome.kind === "invalid" ? outcome.errors : {});
    setFailed(outcome.kind === "failed");
    setConfirmed(outcome.kind === "ok");
    if (outcome.kind === "ok") setSaved(form);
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
        title={saved?.name || "Editar cliente"}
        description="Atualize o contato e a identificação deste cliente."
      />
      {failed && (
        <Banner title="Não foi possível concluir." tone="danger">
          Seus dados foram mantidos. Confira os campos e tente novamente.
        </Banner>
      )}
      {archived && (
        <Banner title="Cliente arquivado." tone="info">
          Restaure o cliente na aba Arquivados para editar.
        </Banner>
      )}
      {confirmed && !dirty && <Banner title="Cliente salvo." tone="success" />}
      <div className="page-split">
        <form className="form-surface" onSubmit={submit} noValidate>
          <ClientFields
            value={form}
            errors={errors}
            disabled={archived}
            onChange={(next) => {
              setConfirmed(false);
              setForm(next);
            }}
          />
          {!archived && (
            <div className="form-actions">
              <Button type="submit" disabled={pending}>
                {pending ? "Salvando…" : "Salvar alterações"}
              </Button>
            </div>
          )}
        </form>
        <aside className="page-aside">
          <section className="aside-card" aria-labelledby="client-summary">
            <h2 id="client-summary">Resumo</h2>
            <dl className="aside-facts">
              <div>
                <dt>Etapa</dt>
                <dd>{stageLabels[stage]}</dd>
              </div>
              <div>
                <dt>Projetos</dt>
                <dd>{projects.length}</dd>
              </div>
            </dl>
            {(saved?.email || saved?.phone) && (
              <div className="aside-actions">
                {saved.email && (
                  <Button asChild variant="outline" size="sm">
                    <a href={`mailto:${saved.email}`}>
                      <Mail />
                      E-mail
                    </a>
                  </Button>
                )}
                {saved.phone && (
                  <Button asChild variant="outline" size="sm">
                    <a
                      href={`https://wa.me/55${saved.phone.replace(/\D/g, "")}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <MessageCircle />
                      WhatsApp
                    </a>
                  </Button>
                )}
              </div>
            )}
          </section>
          <section className="aside-card" aria-labelledby="client-projects">
            <h2 id="client-projects">Projetos</h2>
            {projects.length ? (
              <ul className="aside-list">
                {projects.map((p) => (
                  <li key={p.id}>
                    <Folder size={15} />
                    <div>
                      <Link to="/projetos/$id" params={{ id: String(p.id) }}>
                        {p.name}
                      </Link>
                      <Badge>{projectStatusLabels[p.status]}</Badge>
                    </div>
                    <Link
                      to={nextStep[p.status].to}
                      params={{ id: String(p.id) }}
                      aria-label={nextStep[p.status].label}
                    >
                      <ArrowRight size={15} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p>Nenhum projeto com este cliente ainda.</p>
            )}
            {!archived && (
              <Button asChild variant="outline">
                <Link to="/projetos/novo" search={{ cliente: Number(id) }}>
                  <Plus />
                  Novo projeto para {saved?.name.split(" ")[0]}
                </Link>
              </Button>
            )}
          </section>
        </aside>
      </div>
      <AlertDialog open={blocker.status === "blocked"}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sair sem salvar?</AlertDialogTitle>
            <AlertDialogDescription>
              As alterações feitas neste cliente serão perdidas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={blocker.reset}>Continuar editando</AlertDialogCancel>
            <AlertDialogAction onClick={blocker.proceed}>Sair sem salvar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
