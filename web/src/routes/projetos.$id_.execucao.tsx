import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Check, Pencil, Plus, Send, Trash2 } from "lucide-react";
import {
  addTask,
  deleteStageFile,
  deleteTask,
  getExecution,
  setStageStatus,
  stageFileUrl,
  stageStatusLabels,
  parseStageStatus,
  updateTask,
  uploadStageFile,
  type ExecutionStage,
  type ExecutionTask,
  type Outcome,
} from "@/api";
import { fileMeta, precheck } from "@/attachments";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Banner, Blank, Button, FileRow, Loading, UploadBox, PageHeading } from "@/ui";

export const Route = createFileRoute("/projetos/$id_/execucao")({ component: ExecutionPage });

type Run = (request: Promise<Outcome>, failure: string) => Promise<boolean>;

function ExecutionPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [stages, setStages] = useState<ExecutionStage[]>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [problem, setProblem] = useState<string>();

  const refresh = useCallback(async () => {
    const outcome = await getExecution(id);
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    if (outcome.kind !== "ok") return setLoadFailed(true);
    setStages(outcome.value);
  }, [id, navigate]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const run: Run = async (request, failure) => {
    setProblem(undefined);
    const outcome = await request;
    if (outcome.kind === "unauthorized") {
      await navigate({ to: "/entrar" });
      return false;
    }
    const ok = outcome.kind === "ok";
    if (!ok) setProblem(failure);
    await refresh();
    return ok;
  };

  const tasks = stages?.flatMap((stage) => stage.tasks) ?? [];
  const done = tasks.filter((task) => task.done).length;

  return (
    <>
      <PageHeading
        title="Execução"
        description="Marque tarefas, avance cada etapa e guarde os arquivos de trabalho."
      />
      {loadFailed && (
        <Banner title="Não foi possível carregar a execução." tone="danger">
          Tente novamente em instantes.
        </Banner>
      )}
      {problem && <Banner title={problem} tone="danger" />}
      {!stages && !loadFailed && <Loading />}
      {stages?.length === 0 && (
        <Blank
          title="Nenhuma etapa para acompanhar."
          description="As etapas do contrato assinado aparecem aqui."
        />
      )}
      {!!stages?.length && (
        <div className="page-split">
          <div className="stage-stack">
            {stages.map((stage, index) => (
              <StageCard
                key={stage.id}
                index={index}
                projectId={id}
                stage={stage}
                run={run}
                onProblem={setProblem}
              />
            ))}
          </div>
          <aside className="page-aside" data-lead>
            <nav className="aside-card" aria-label="Etapas da execução">
              <h2>Progresso</h2>
              {!!tasks.length && (
                <div className="exec-progress" aria-label="Progresso das tarefas">
                  <div>
                    <strong>
                      {done} de {tasks.length} tarefas concluídas
                    </strong>
                    <span>{Math.round((done / tasks.length) * 100)}%</span>
                  </div>
                  <span className="exec-progress-bar">
                    <span style={{ width: `${(done / tasks.length) * 100}%` }} />
                  </span>
                </div>
              )}
              <ol className="section-nav">
                {stages.map((stage, index) => (
                  <li key={stage.id}>
                    <a
                      href={`#etapa-${stage.id}`}
                      data-active={stage.status === "in_progress"}
                      onClick={(event) => {
                        event.preventDefault();
                        document
                          .getElementById(`etapa-${stage.id}`)
                          ?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }}
                    >
                      <span data-done={stage.status === "done"}>
                        {stage.status === "done" ? <Check size={12} /> : index + 1}
                      </span>
                      {stage.name}
                      <small>
                        {stage.tasks.filter((task) => task.done).length}/{stage.tasks.length}
                      </small>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
            <div className="aside-buttons">
              <Button asChild>
                <Link to="/projetos/$id/entrega" params={{ id }}>
                  <Send />
                  Publicar entrega
                </Link>
              </Button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

function StageCard({
  index,
  projectId,
  stage,
  run,
  onProblem,
}: {
  index: number;
  projectId: string;
  stage: ExecutionStage;
  run: Run;
  onProblem: (problem: string) => void;
}) {
  const [title, setTitle] = useState("");
  const finished = stage.tasks.filter((task) => task.done).length;

  async function submitTask(event: FormEvent) {
    event.preventDefault();
    if (await run(addTask(projectId, stage.id, title), "Não foi possível adicionar a tarefa."))
      setTitle("");
  }

  async function upload(chosen: File[]) {
    const rejections = new Set<string>();
    for (const file of chosen) {
      const rejection = precheck(file);
      if (rejection) {
        rejections.add(rejection);
        continue;
      }
      await run(
        uploadStageFile(projectId, stage.id, file),
        `Não foi possível enviar ${file.name}.`,
      );
    }
    if (rejections.size > 0) onProblem([...rejections].join(" "));
  }

  return (
    <section className="surface stage-card" id={`etapa-${stage.id}`} data-status={stage.status}>
      <header className="stage-card-head">
        <span className={`phase-number ${stage.status === "done" ? "done" : ""}`}>
          {stage.status === "done" ? <Check size={14} /> : String(index + 1).padStart(2, "0")}
        </span>
        <div>
          <h2>{stage.name}</h2>
          {(stage.timing || stage.deliverable) && (
            <small>{[stage.timing, stage.deliverable].filter(Boolean).join(" · ")}</small>
          )}
        </div>
        <NativeSelect
          aria-label={`Status de ${stage.name}`}
          value={stage.status}
          onChange={(event) => {
            const status = parseStageStatus(event.target.value);
            if (status)
              run(
                setStageStatus(projectId, stage.id, status),
                "Não foi possível salvar a alteração.",
              );
          }}
        >
          {Object.entries(stageStatusLabels).map(([value, label]) => (
            <NativeSelectOption key={value} value={value}>
              {label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </header>
      <div className="stage-card-label">
        <span>Tarefas</span>
        {!!stage.tasks.length && (
          <small>
            {finished}/{stage.tasks.length}
          </small>
        )}
      </div>
      <ul className="task-list">
        {stage.tasks.map((task) => (
          <TaskRow key={task.id} projectId={projectId} task={task} run={run} />
        ))}
      </ul>
      <form className="task-add" onSubmit={submitTask}>
        <Plus size={16} aria-hidden />
        <Input
          aria-label={`Nova tarefa em ${stage.name}`}
          placeholder="Adicionar tarefa"
          required
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        {title.trim() && (
          <Button type="submit" size="sm">
            Adicionar tarefa
          </Button>
        )}
      </form>
      {!!stage.files.length && (
        <div className="stage-card-label">
          <span>Arquivos de trabalho</span>
          <small>{stage.files.length}</small>
        </div>
      )}
      {stage.files.map((file) => (
        <FileRow
          key={file.id}
          name={file.name}
          meta={fileMeta(file)}
          href={stageFileUrl(projectId, stage.id, file.id)}
          onRemove={() =>
            run(
              deleteStageFile(projectId, stage.id, file.id),
              `Não foi possível remover ${file.name}.`,
            )
          }
        />
      ))}
      <UploadBox onFiles={upload} compact />
    </section>
  );
}

function TaskRow({ projectId, task, run }: { projectId: string; task: ExecutionTask; run: Run }) {
  const [title, setTitle] = useState<string>();

  async function rename(event: FormEvent) {
    event.preventDefault();
    if (await run(updateTask(projectId, task.id, { title }), "Não foi possível renomear a tarefa."))
      setTitle(undefined);
  }

  return (
    <li className="task-row" data-done={task.done}>
      <Checkbox
        aria-label={task.title}
        checked={task.done}
        onCheckedChange={(checked) =>
          run(
            updateTask(projectId, task.id, { done: checked === true }),
            "Não foi possível salvar a alteração.",
          )
        }
      />
      {title === undefined ? (
        <>
          <span className="task-title">{task.title}</span>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Renomear tarefa ${task.title}`}
            onClick={() => setTitle(task.title)}
          >
            <Pencil />
          </Button>
        </>
      ) : (
        <form className="task-add" onSubmit={rename}>
          <Input
            aria-label={`Novo nome da tarefa ${task.title}`}
            required
            autoFocus
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          <Button type="submit" variant="outline">
            Salvar
          </Button>
          <Button type="button" variant="ghost" onClick={() => setTitle(undefined)}>
            Cancelar
          </Button>
        </form>
      )}
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Remover tarefa ${task.title}`}
        onClick={() => run(deleteTask(projectId, task.id), "Não foi possível remover a tarefa.")}
      >
        <Trash2 />
      </Button>
    </li>
  );
}
