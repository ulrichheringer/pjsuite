import {
  Check,
  CheckCircle2,
  FileSignature,
  FileText,
  GripVertical,
  Image,
  Layers,
  Plus,
  Send,
} from "lucide-react";
import { Badge, type JourneyStep } from "@/ui";

export const flowLabels = ["Montagem", "Contrato", "Assinatura", "Execução", "Entrega"];

export const journeyAt = (at: number): JourneyStep[] =>
  flowLabels.map((label, i) => ({
    label,
    state: i < at ? "done" : i === at ? "current" : "upcoming",
  }));

export const flow = [
  { icon: Layers, title: "Monte do seu jeito", text: "Etapas, prazos, tarefas e pagamento." },
  { icon: FileText, title: "Contrato versionado", text: "Cada mudança vira uma nova versão." },
  { icon: Send, title: "Assinatura por link", text: "O cliente assina sem criar conta." },
  { icon: CheckCircle2, title: "Execução visível", text: "O cliente acompanha o andamento." },
  { icon: Image, title: "Entrega aprovada", text: "Ajustes e aprovação no mesmo lugar." },
];

const visuals = [BuildVisual, ContractVisual, SignVisual, ExecutionVisual, DeliveryVisual];

export function FlowVisual({ at }: { at: number }) {
  const Visual = visuals[at]!;
  return <Visual />;
}

function BuildVisual() {
  return (
    <div className="mini-card">
      {["Descoberta e alinhamento", "Cobertura do evento", "Tratamento e curadoria"].map(
        (stage, i) => (
          <div className="mini-stage" key={stage}>
            <GripVertical size={14} />
            <span className="phase-number">{String(i + 1).padStart(2, "0")}</span>
            <div>
              <strong>{stage}</strong>
              <small>{["Até 05 out", "12 out · 14h às 22h", "Até 20 dias após"][i]}</small>
            </div>
          </div>
        ),
      )}
      <div className="mini-add">
        <Plus size={14} /> Adicionar etapa
      </div>
    </div>
  );
}

function ContractVisual() {
  return (
    <div className="mini-versions">
      <div className="mini-card mini-version back">
        <small>Versão 1</small>
        <strong>Preservada</strong>
      </div>
      <div className="mini-card mini-version">
        <div className="mini-version-head">
          <span className="eyebrow">CONTRATO · VERSÃO 2</span>
          <Badge>Enviado</Badge>
        </div>
        <strong>Casamento Clara e Miguel</strong>
        <p>Inclui ensaio pré-wedding a pedido da cliente.</p>
        <code>49dfd383 43ff9068 39d60355</code>
      </div>
    </div>
  );
}

function SignVisual() {
  return (
    <div className="mini-card mini-sign">
      <span className="eyebrow">VERSÃO 2</span>
      <strong>Está tudo como combinado?</strong>
      <div className="mini-input">Clara Mendes</div>
      <div className="mini-input">clara@exemplo.com</div>
      <span className="mini-button">
        <FileSignature size={14} /> Assinar contrato
      </span>
      <small>
        <Check size={12} /> Sem cadastro, sem senha.
      </small>
    </div>
  );
}

function ExecutionVisual() {
  return (
    <div className="mini-card">
      <div className="app-mini-progress">
        <span>3 de 4 etapas</span>
        <b>75%</b>
        <i>
          <i style={{ width: "75%" }} />
        </i>
      </div>
      <ul className="app-mini-tasks">
        {[
          ["Descoberta e alinhamento", "Concluído"],
          ["Cobertura do evento", "Concluído"],
          ["Tratamento e curadoria", "Concluído"],
          ["Entrega final", "Em execução"],
        ].map(([stage, status]) => (
          <li key={stage} data-done={status === "Concluído"}>
            <span>{status === "Concluído" && <Check size={10} />}</span>
            {stage}
            <Badge>{status}</Badge>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DeliveryVisual() {
  return (
    <div className="mini-card mini-delivery">
      <span className="eyebrow">ENTREGA 1</span>
      <strong>Galeria final</strong>
      {["galeria-final.zip · 1,8 GB", "selecao-album.pdf · 12 MB"].map((file) => (
        <div className="mini-file" key={file}>
          <FileText size={14} /> {file}
        </div>
      ))}
      <div className="mini-actions">
        <span className="mini-button">
          <Check size={14} /> Aprovar
        </span>
        <span className="mini-button ghost">Pedir ajuste</span>
      </div>
    </div>
  );
}
