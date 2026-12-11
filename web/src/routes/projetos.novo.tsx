import { useEffect, useState, type FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  FileText,
  Layers,
  Pencil,
  Send,
  SlidersHorizontal,
} from "lucide-react";
import { createProject, listClients, type Client, type FieldErrors } from "@/api";
import { ProjectFields, emptyProject } from "@/project-fields";
import { Banner, Button, PageHeading } from "@/ui";

export const Route = createFileRoute("/projetos/novo")({
  component: NewProjectPage,
  validateSearch: (search: Record<string, unknown>): { cliente?: number } => ({
    cliente: Number(search.cliente) || undefined,
  }),
});

const nextSteps = [
  {
    icon: Pencil,
    title: "Detalhes",
    text: "Nome, cliente e objetivo. É o que você preenche agora.",
  },
  { icon: Layers, title: "Montagem", text: "Escopo, etapas, prazos, valores e anexos." },
  { icon: SlidersHorizontal, title: "Visibilidade", text: "Escolha o que o cliente vê." },
  { icon: FileText, title: "Contrato", text: "Gerado da proposta, com versões." },
  { icon: Send, title: "Envio", text: "Um link para o cliente revisar e assinar." },
];

function NewProjectPage() {
  const navigate = useNavigate();
  const { cliente } = Route.useSearch();
  const [form, setForm] = useState(emptyProject);
  const [clients, setClients] = useState<Client[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    listClients().then((outcome) => {
      if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
      if (outcome.kind !== "ok") return setFailed(true);
      setClients(outcome.value);
      const preset = outcome.value.find((c) => c.id === cliente);
      setForm((current) => ({ ...current, clientId: preset?.id ?? outcome.value[0]?.id ?? 0 }));
    });
  }, [navigate, cliente]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    const outcome = await createProject(form);
    setPending(false);
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    if (outcome.kind === "ok") {
      return navigate({ to: "/projetos/$id/montagem", params: { id: String(outcome.value.id) } });
    }
    setErrors(outcome.kind === "invalid" ? outcome.errors : {});
    setFailed(outcome.kind === "failed");
  }

  return (
    <>
      <PageHeading
        back={
          <Link to="/projetos" className="back-link">
            <ArrowLeft size={16} />
            Voltar para projetos
          </Link>
        }
        eyebrow="NOVO PROJETO"
        title="Comece pelo essencial."
        description="Dê contexto agora. Etapas, prazos e pagamentos ganham forma na montagem."
      />
      {failed && (
        <Banner title="Não foi possível concluir." tone="danger">
          Seus dados foram mantidos. Confira os campos e tente novamente.
        </Banner>
      )}
      <div className="page-split">
        <form className="form-surface" onSubmit={submit} noValidate>
          <ProjectFields
            value={form}
            errors={errors}
            clients={clients}
            chooseStructure
            onChange={setForm}
          />
          <div className="form-actions">
            <Button variant="outline" asChild>
              <Link to="/projetos">Cancelar</Link>
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Salvando…" : "Criar e montar projeto"}
              <ArrowRight />
            </Button>
          </div>
        </form>
        <aside className="page-aside">
          <section className="aside-card" aria-labelledby="steps-title">
            <h2 id="steps-title">Do rascunho ao link</h2>
            <ol className="aside-steps">
              {nextSteps.map(({ icon: Icon, title, text }, i) => (
                <li key={title} data-state={i === 0 ? "current" : undefined}>
                  <span>
                    <Icon size={14} />
                  </span>
                  <div>
                    <strong>{title}</strong>
                    <small>{text}</small>
                  </div>
                </li>
              ))}
            </ol>
            <p>Nada é enviado ao cliente até você gerar o link.</p>
          </section>
        </aside>
      </div>
    </>
  );
}
