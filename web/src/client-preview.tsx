import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { paymentKindLabels, timingKindLabels, type ClientView } from "@/api";
import { money } from "@/format";
import { FileRow, Section } from "@/ui";

const sizeText = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;

export function ClientPreview({ view, brand = true }: { view: ClientView; brand?: boolean }) {
  const blocks: ReactNode[] = [];
  if (view.scope) {
    blocks.push(
      <Section key="scope" label="O que vamos criar">
        <p>{view.scope.scope}</p>
        {view.scope.outcome && <p>{view.scope.outcome}</p>}
      </Section>,
    );
  }
  if (view.stages) {
    blocks.push(
      <Section key="stages" label="Do primeiro encontro à entrega">
        <div className="phase-list client-phases">
          {view.stages.map((stage, i) => (
            <div key={i}>
              <span className="phase-number">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <strong>{stage.name}</strong>
                <small>
                  {stage.timingKind === "none"
                    ? timingKindLabels.none
                    : `${timingKindLabels[stage.timingKind]} · ${stage.timing || "prazo a definir"}`}
                </small>
              </div>
            </div>
          ))}
        </div>
      </Section>,
    );
  }
  if (view.deliverables) {
    blocks.push(
      <Section key="deliverables" label="O que você recebe">
        <ul className="deliverable-list">
          {view.deliverables.map((item, i) => (
            <li key={i}>
              <Check size={16} />
              <span>
                <strong>{item.stage}</strong> · {item.text}
              </span>
            </li>
          ))}
        </ul>
      </Section>,
    );
  }
  const price = view.price;
  if (price) {
    blocks.push(
      <Section key="price" label="Investimento">
        <div className="price">{money.format(price.priceCents / 100)}</div>
        <div className="client-payment-plan">
          {price.payments.map((payment, i) => (
            <p key={i}>
              <span>
                <strong>{paymentKindLabels[payment.kind]}</strong>
                <small>{payment.due}</small>
              </span>
              <span className="payment-amount">
                <strong>{money.format((price.priceCents * payment.percent) / 10000)}</strong>
                <small>{payment.percent}%</small>
              </span>
            </p>
          ))}
        </div>
      </Section>,
    );
  }
  if (view.attachments?.length) {
    blocks.push(
      <Section key="attachments" label="Arquivos do projeto">
        {view.attachments.map((file, i) => (
          <FileRow key={i} name={file.name} meta={sizeText(file.size)} />
        ))}
      </Section>,
    );
  }
  return (
    <>
      <div className="client-project-intro">
        {brand && (
          <span className="eyebrow">
            {(view.professional.company || view.professional.name).toUpperCase()}
          </span>
        )}
        <h1>{view.project}</h1>
        <dl className="client-byline">
          <div>
            <dt>Preparado por</dt>
            <dd>{view.professional.name}</dd>
          </div>
          <div>
            <dt>Para</dt>
            <dd>{view.client.name}</dd>
          </div>
        </dl>
      </div>
      {blocks}
    </>
  );
}
