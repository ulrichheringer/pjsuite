import { projectStatusLabels, type Deliveries, type Portal, type Project } from "@/api";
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
