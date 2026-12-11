import { projectStatusLabels, type Deliveries, type Portal, type Project, type Share } from "@/api";
import type { JourneyStep } from "@/ui";

const steps = (labels: string[], at: number, alert = false): JourneyStep[] =>
  labels.map((label, i) => ({
    label,
    state: i < at ? "done" : i > at ? "upcoming" : alert ? "alert" : "current",
  }));

const stepOf: Record<Project["status"], number> = {
  draft: 0,
  final: 2,
  sent: 2,
  viewed: 2,
  changes_requested: 2,
  refused: 2,
  signed: 3,
};

export function projectJourney(project: Project, deliveries?: Deliveries) {
  const at =
    deliveries?.phase === "completed"
      ? 5
      : deliveries?.published.length
        ? 4
        : stepOf[project.status];
  const sending =
    project.status === "final"
      ? "Pronto para enviar"
      : at === 2
        ? projectStatusLabels[project.status]
        : at > 2
          ? "Assinado"
          : "Envio";
  return steps(
    ["Montagem", "Contrato", sending, "Execução", at === 5 ? "Concluído" : "Entrega"],
    at,
    project.status === "changes_requested" || project.status === "refused",
  );
}

export function portalJourney(portal: Portal, signing: boolean) {
  const at = portal.completedAt
    ? 4
    : portal.deliveries?.length
      ? 3
      : portal.signature
        ? 2
        : signing
          ? 1
          : 0;
  const first =
    portal.status === "changes_requested"
      ? "Ajuste pedido"
      : portal.status === "refused"
        ? "Recusado"
        : "Proposta";
  return steps(
    [first, "Assinatura", "Execução", at === 4 ? "Concluído" : "Entrega"],
    at,
    at === 0 && first !== "Proposta",
  );
}

export type Next = {
  label: string;
  to:
    | "/projetos/$id/montagem"
    | "/projetos/$id/compartilhar"
    | "/projetos/$id/historico"
    | "/projetos/$id/revisao"
    | "/projetos/$id/execucao";
};

export const nextStep: Record<Project["status"], Next> = {
  draft: { label: "Continuar montagem", to: "/projetos/$id/montagem" },
  final: { label: "Enviar ao cliente", to: "/projetos/$id/compartilhar" },
  sent: { label: "Aguardando o cliente", to: "/projetos/$id/compartilhar" },
  viewed: { label: "Cliente visualizou", to: "/projetos/$id/compartilhar" },
  changes_requested: { label: "Revisar pedido de alteração", to: "/projetos/$id/revisao" },
  refused: { label: "Ver motivo da recusa", to: "/projetos/$id/historico" },
  signed: { label: "Acompanhar execução", to: "/projetos/$id/execucao" },
};

export type NextAction = {
  tone: "info" | "warning" | "success" | "danger";
  title: string;
  text: string;
  cta: { label: string; to: Next["to"] | "/projetos/$id/entrega" | "/projetos/$id/conclusao" };
};

export function nextAction(
  project: Project,
  share?: Share,
  deliveries?: Deliveries,
  progress?: { done: number; total: number },
): NextAction {
  const latest = deliveries?.published.at(-1);
  if (project.status === "signed") {
    if (deliveries?.phase === "completed")
      return {
        tone: "success",
        title: "Projeto concluído",
        text: "A entrega final foi aprovada e o projeto está encerrado.",
        cta: { label: "Ver conclusão", to: "/projetos/$id/conclusao" },
      };
    if (latest?.response?.kind === "adjust")
      return {
        tone: "warning",
        title: `O cliente pediu ajuste na entrega ${latest.number}`,
        text: latest.response.message,
        cta: { label: "Ver entregas", to: "/projetos/$id/entrega" },
      };
    if (latest?.response?.kind === "approve")
      return {
        tone: "success",
        title: `Entrega ${latest.number} aprovada`,
        text: "Tudo certo para encerrar o projeto.",
        cta: { label: "Concluir projeto", to: "/projetos/$id/conclusao" },
      };
    if (latest)
      return {
        tone: "info",
        title: `Entrega ${latest.number} aguardando o cliente`,
        text: `“${latest.title}” foi publicada. O cliente pode aprovar ou pedir ajuste pelo link.`,
        cta: { label: "Ver entregas", to: "/projetos/$id/entrega" },
      };
    return {
      tone: "info",
      title: "Em execução",
      text: progress?.total
        ? `${progress.done} de ${progress.total} etapas concluídas. O cliente acompanha o andamento pelo link.`
        : "Marque etapas e tarefas. O cliente acompanha o andamento pelo link.",
      cta: { label: "Acompanhar execução", to: "/projetos/$id/execucao" },
    };
  }
  const actions: Record<Exclude<Project["status"], "signed">, NextAction> = {
    draft: {
      tone: "info",
      title: "Continue a montagem",
      text: "Defina escopo, etapas, prazos e pagamento. Depois finalize o contrato e envie o link.",
      cta: { label: "Continuar montagem", to: "/projetos/$id/montagem" },
    },
    final: {
      tone: "info",
      title: "Contrato pronto para enviar",
      text: "Gere o link seguro e envie ao cliente pelo seu canal.",
      cta: { label: "Enviar ao cliente", to: "/projetos/$id/compartilhar" },
    },
    sent: {
      tone: "info",
      title: "Aguardando o cliente abrir o link",
      text: "Você recebe um aviso quando ele visualizar, pedir ajuste ou assinar.",
      cta: { label: "Ver link do cliente", to: "/projetos/$id/compartilhar" },
    },
    viewed: {
      tone: "info",
      title: "O cliente abriu a proposta",
      text: "Agora é com ele: assinar ou pedir um ajuste. Você será avisado.",
      cta: { label: "Ver link do cliente", to: "/projetos/$id/compartilhar" },
    },
    changes_requested: {
      tone: "warning",
      title: "O cliente pediu uma alteração",
      text: share?.request?.message || "Revise o pedido e publique uma nova versão.",
      cta: { label: "Revisar pedido", to: "/projetos/$id/revisao" },
    },
    refused: {
      tone: "danger",
      title: "O cliente recusou a proposta",
      text: share?.request?.message || "Veja o histórico para entender o motivo.",
      cta: { label: "Ver histórico", to: "/projetos/$id/historico" },
    },
  };
  return actions[project.status];
}
