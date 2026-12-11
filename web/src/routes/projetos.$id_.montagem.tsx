import { useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  EyeOff,
  Pencil,
  Plus,
  Save,
} from "lucide-react";
import {
  createStage,
  deleteStage,
  getProject,
  listStages,
  reorderStages,
  saveBuilder,
  timingKindLabels,
  updateStage,
  type BuilderInput,
  type FieldErrors,
  type Outcome,
  type Project,
  type Stage,
  type StageInput,
} from "@/api";
import { StageDialog } from "@/stage-dialog";
import { PaymentPlan } from "@/payment-plan";
import { Attachments } from "@/attachments";
import { Banner, Button, Field, Loading, Section, PageHeading } from "@/ui";

const sections = [
  { id: "escopo", label: "Escopo" },
  { id: "etapas", label: "Etapas e entregáveis" },
  { id: "resultado", label: "Resultado final" },
  { id: "investimento", label: "Investimento" },
  { id: "anexos", label: "Anexos" },
] as const;

function useActiveSection(ready: boolean) {
  const [active, setActive] = useState<string>(sections[0].id);
  useEffect(() => {
    if (!ready || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((entry) => entry.isIntersecting);
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: "-96px 0px -60% 0px" },
    );
    for (const { id } of sections) {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, [ready]);
  return active;
}

export const Route = createFileRoute("/projetos/$id_/montagem")({ component: BuilderPage });

function StageRow({
  stage,
  number,
  first,
  last,
  readOnly,
  onEdit,
  onMove,
}: {
  stage: Stage;
  number: number;
  first: boolean;
  last: boolean;
  readOnly: boolean;
  onEdit: () => void;
  onMove: (direction: -1 | 1) => void;
}) {
  const timing =
    stage.timingKind === "none"
      ? timingKindLabels.none
      : `${timingKindLabels[stage.timingKind]} · ${stage.timing || "prazo a definir"}`;
  return (
    <div className="phase-item">
      <span className="phase-number">{String(number).padStart(2, "0")}</span>
      <div className="phase-content">
        <div className="phase-title-line">
          <h3>{stage.name}</h3>
          {!stage.visible && (
            <span className="private-label">
              <EyeOff size={12} /> interno
            </span>
          )}
        </div>
        <small>{timing}</small>
        <p>
          {stage.tasks.length} {stage.tasks.length === 1 ? "tarefa" : "tarefas"}
          {stage.deliverable ? ` · ${stage.deliverable}` : " · sem entregável"}
        </p>
      </div>
      {!readOnly && (
        <>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Mover ${stage.name} para cima`}
            disabled={first}
            onClick={() => onMove(-1)}
          >
            <ChevronUp size={16} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Mover ${stage.name} para baixo`}
            disabled={last}
            onClick={() => onMove(1)}
          >
            <ChevronDown size={16} />
          </Button>
          <Button variant="ghost" size="icon" aria-label={`Editar ${stage.name}`} onClick={onEdit}>
            <Pencil size={16} />
          </Button>
        </>
      )}
    </div>
  );
}

function BuilderPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState<Project>();
  const [stages, setStages] = useState<Stage[]>([]);
  const [text, setText] = useState<BuilderInput>({ scope: "", outcome: "", notes: "" });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [loadFailed, setLoadFailed] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);
  const [dialog, setDialog] = useState<{ stage?: Stage }>();
  const [dialogErrors, setDialogErrors] = useState<FieldErrors>({});
  const [dialogProblem, setDialogProblem] = useState<string>();
  const active = useActiveSection(!!project);

  useEffect(() => {
    Promise.all([getProject(id), listStages(id)]).then(([current, list]) => {
      if (current.kind === "unauthorized" || list.kind === "unauthorized") {
        return navigate({ to: "/entrar" });
      }
      if (current.kind !== "ok" || list.kind !== "ok") return setLoadFailed(true);
      const { scope, outcome, notes } = current.value;
      setProject(current.value);
      setStages(list.value);
      setText({ scope, outcome, notes });
    });
  }, [id, navigate]);

  if (!project) {
    return (
      <>
        {loadFailed ? (
          <Banner title="Não foi possível carregar a montagem." tone="danger">
            Tente novamente em instantes.
          </Banner>
        ) : (
          <Loading />
        )}
      </>
    );
  }

  async function refreshStages() {
    const list = await listStages(id);
    if (list.kind === "unauthorized") return navigate({ to: "/entrar" });
    if (list.kind !== "ok") return setProblem("Não foi possível atualizar as etapas.");
    setStages(list.value);
  }

  async function save() {
    setPending(true);
    const outcome = await saveBuilder(id, text);
    setPending(false);
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    setErrors(outcome.kind === "invalid" ? outcome.errors : {});
    setProblem(outcome.kind === "ok" ? undefined : "Não foi possível salvar a montagem.");
    setSaved(outcome.kind === "ok");
  }

  async function changeStage(request: Promise<Outcome>, failure: string) {
    setPending(true);
    const outcome = await request;
    setPending(false);
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    setDialogErrors(outcome.kind === "invalid" ? outcome.errors : {});
    if (outcome.kind !== "ok")
      return setDialogProblem(outcome.kind === "failed" ? failure : undefined);
    setDialog(undefined);
    await refreshStages();
  }

  async function move(index: number, direction: -1 | 1) {
    const ids = stages.map((stage) => stage.id);
    [ids[index], ids[index + direction]] = [ids[index + direction]!, ids[index]!];
    const outcome = await reorderStages(id, ids);
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    if (outcome.kind !== "ok") return setProblem("Não foi possível reordenar as etapas.");
    setProblem(undefined);
    await refreshStages();
  }

  function openDialog(stage?: Stage) {
    setDialogErrors({});
    setDialogProblem(undefined);
    setDialog({ stage });
  }

  const change = (patch: Partial<BuilderInput>) => {
    setSaved(false);
    setText({ ...text, ...patch });
  };

  return (
    <>
      <PageHeading
        title="Montagem do projeto"
        description="Monte uma estrutura que acompanha o seu jeito de trabalhar."
      />
      {problem && (
        <Banner title={problem} tone="danger">
          Seus dados foram mantidos. Confira os campos e tente novamente.
        </Banner>
      )}
      {saved && <Banner title="Montagem salva." tone="success" />}
      <div className="page-split">
        <div className="stack">
          <Section id="escopo" label="01 / Escopo">
            <Field
              label="O que será feito e qual resultado deve ser alcançado?"
              area
              value={text.scope}
              error={errors.scope}
              disabled={project.archived}
              onChange={(scope) => change({ scope })}
            />
          </Section>
          <Section id="etapas" label="02 / Etapas, tarefas e entregáveis">
            <p className="section-intro">
              Crie quantas etapas precisar. Cada uma pode ter data, período, duração relativa ou
              apenas um marco de conclusão.
            </p>
            <div className="phase-list">
              {stages.map((stage, i) => (
                <StageRow
                  key={stage.id}
                  stage={stage}
                  number={i + 1}
                  first={i === 0}
                  last={i === stages.length - 1}
                  readOnly={project.archived}
                  onEdit={() => openDialog(stage)}
                  onMove={(direction) => move(i, direction)}
                />
              ))}
            </div>
            {!project.archived && (
              <button className="add-phase-row" type="button" onClick={() => openDialog()}>
                <Plus size={18} />
                <span>
                  <strong>Adicionar nova etapa</strong>
                  <small>Defina tarefas, prazo, entregável e visibilidade.</small>
                </span>
              </button>
            )}
          </Section>
          <Section id="resultado" label="03 / Resultado final">
            <Field
              label="O que encerra o projeto?"
              area
              value={text.outcome}
              error={errors.outcome}
              disabled={project.archived}
              onChange={(outcome) => change({ outcome })}
            />
          </Section>
          <PaymentPlan projectId={id} readOnly={project.archived} />
          <Attachments projectId={id} readOnly={project.archived} />
        </div>
        <aside className="page-aside" data-collapse-nav>
          <nav className="aside-card" aria-label="Seções da montagem">
            <h2>Nesta página</h2>
            <ol className="section-nav">
              {sections.map((section, i) => {
                const done =
                  section.id === "escopo"
                    ? !!text.scope.trim()
                    : section.id === "etapas"
                      ? stages.length > 0
                      : section.id === "resultado"
                        ? !!text.outcome.trim()
                        : false;
                return (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      data-active={active === section.id}
                      onClick={(event) => {
                        event.preventDefault();
                        document
                          .getElementById(section.id)
                          ?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }}
                    >
                      <span data-done={done}>{done ? <Check size={12} /> : i + 1}</span>
                      {section.label}
                      {section.id === "etapas" && <small>{stages.length}</small>}
                    </a>
                  </li>
                );
              })}
            </ol>
          </nav>
          <section className="aside-card" aria-labelledby="notes-title">
            <h2 id="notes-title">Notas internas</h2>
            <Field
              label="Só você vê"
              area
              value={text.notes}
              error={errors.notes}
              disabled={project.archived}
              onChange={(notes) => change({ notes })}
            />
            <p className="aside-hint">
              <EyeOff size={14} /> Nunca aparece para o cliente.
            </p>
          </section>
          {!project.archived && (
            <div className="aside-buttons">
              <Button disabled={pending} onClick={save}>
                <Save />
                {pending ? "Salvando…" : "Salvar rascunho"}
              </Button>
              <Button asChild variant="outline">
                <Link to="/projetos/$id/visibilidade" params={{ id }}>
                  Próximo: visibilidade
                  <ArrowRight />
                </Link>
              </Button>
            </div>
          )}
        </aside>
      </div>
      {dialog && (
        <StageDialog
          key={dialog.stage?.id ?? "new"}
          stage={dialog.stage}
          errors={dialogErrors}
          problem={dialogProblem}
          pending={pending}
          onClose={() => setDialog(undefined)}
          onSave={(input: StageInput) =>
            changeStage(
              dialog.stage ? updateStage(id, dialog.stage.id, input) : createStage(id, input),
              "Não foi possível salvar a etapa.",
            )
          }
          onRemove={() =>
            dialog.stage &&
            changeStage(deleteStage(id, dialog.stage.id), "Não foi possível remover a etapa.")
          }
        />
      )}
    </>
  );
}
