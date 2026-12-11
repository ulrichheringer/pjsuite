"use client";
import { useId, type ReactNode } from "react";
import {
  Check,
  AlertCircle,
  Info,
  FileText,
  Download,
  Upload,
  FolderOpen,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
  EmptyMedia,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { dateTime } from "@/format";
export { Button };
export function Field({
  label,
  value,
  placeholder,
  type = "text",
  area = false,
  error,
  required = false,
  onChange,
  disabled = false,
  mask,
  hint,
  prefix,
  inputMode,
  autoComplete,
}: {
  label: string;
  value?: string;
  placeholder?: string;
  type?: string;
  area?: boolean;
  error?: string;
  required?: boolean;
  onChange?: (v: string) => void;
  disabled?: boolean;
  mask?: (v: string) => string;
  hint?: string;
  prefix?: string;
  inputMode?: "text" | "numeric" | "decimal" | "tel" | "email";
  autoComplete?: string;
}) {
  const id = useId();
  const shown = mask && value !== undefined ? mask(value) : value;
  const describedBy = error ? id + "-error" : hint ? id + "-hint" : undefined;
  const input = (
    <Input
      id={id}
      type={type}
      defaultValue={onChange ? undefined : shown}
      value={onChange ? shown : undefined}
      onChange={(e) => onChange?.(mask ? mask(e.target.value) : e.target.value)}
      placeholder={placeholder}
      aria-invalid={!!error}
      aria-describedby={describedBy}
      required={required}
      disabled={disabled}
      inputMode={inputMode}
      autoComplete={autoComplete}
    />
  );
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      {area ? (
        <Textarea
          id={id}
          defaultValue={onChange ? undefined : value}
          value={onChange ? value : undefined}
          onChange={(e) => onChange?.(e.target.value)}
          placeholder={placeholder}
          aria-invalid={!!error}
          aria-describedby={error ? id + "-error" : undefined}
          required={required}
          disabled={disabled}
        />
      ) : prefix ? (
        <div className="field-affix">
          <span aria-hidden="true">{prefix}</span>
          {input}
        </div>
      ) : (
        input
      )}
      {hint && !error && (
        <span className="field-hint" id={id + "-hint"}>
          {hint}
        </span>
      )}
      {error && (
        <span className="field-error" id={id + "-error"}>
          <AlertCircle size={14} />
          {error}
        </span>
      )}
    </div>
  );
}
export function Choice({
  label,
  options,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  options: string[];
  value?: string;
  onChange?: (v: string) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Select
        value={value}
        defaultValue={value ? undefined : options[0]}
        onValueChange={onChange}
        disabled={disabled}
      >
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
export function PageHeading({
  eyebrow,
  title,
  description,
  back,
  children,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  back?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="page-heading">
      <div>
        {back}
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </header>
  );
}
export function Section({
  label,
  id,
  children,
}: {
  label: string;
  id?: string;
  children: ReactNode;
}) {
  return (
    <section className="surface" id={id}>
      <div className="row-between section-heading">
        <h2>{label}</h2>
      </div>
      {children}
    </section>
  );
}
export function Badge({ children }: { children: string }) {
  const type = ["Assinado", "Concluído"].includes(children)
    ? "success"
    : ["Alteração solicitada", "Aguardando ajuste"].includes(children)
      ? "warning"
      : children === "Recusado"
        ? "danger"
        : ["Enviado", "Visto", "Em execução"].includes(children)
          ? "info"
          : "";
  return (
    <span className={`status ${type}`}>
      {type === "success" && <Check size={13} />} {children}
    </span>
  );
}
export type JourneyStep = { label: string; state: "done" | "current" | "alert" | "upcoming" };
export function Journey({
  steps,
  label,
  compact = false,
}: {
  steps: JourneyStep[];
  label: string;
  compact?: boolean;
}) {
  const current = steps.find((step) => step.state === "current" || step.state === "alert");
  if (compact) {
    return (
      <div
        className="journey-compact"
        role="img"
        aria-label={`${label}: ${current?.label ?? steps.at(-1)?.label}`}
      >
        <span>
          {steps.map((step) => (
            <i key={step.label} data-state={step.state} />
          ))}
        </span>
        <small>{current?.label ?? "Concluído"}</small>
      </div>
    );
  }
  return (
    <ol className="journey" aria-label={label}>
      {steps.map((step, i) => (
        <li
          key={step.label}
          data-state={step.state}
          aria-current={step === current ? "step" : undefined}
        >
          <span className="journey-mark">
            {step.state === "done" ? <Check size={12} /> : i + 1}
          </span>
          {step.label}
        </li>
      ))}
    </ol>
  );
}
export function Banner({
  title,
  children,
  tone = "info",
}: {
  title: string;
  children?: ReactNode;
  tone?: string;
}) {
  return (
    <div className={`banner ${tone}`} role={tone === "danger" ? "alert" : "status"}>
      {tone === "success" ? (
        <Check size={20} />
      ) : tone === "danger" || tone === "warning" ? (
        <AlertCircle size={20} />
      ) : (
        <Info size={20} />
      )}
      <div>
        <strong>{title}</strong>
        {children && <p>{children}</p>}
      </div>
    </div>
  );
}
export function Blank({
  title = "Tudo pronto para começar.",
  description = "Seu próximo projeto começa aqui.",
  action,
  onClick,
  icon = <FolderOpen />,
  children,
}: {
  title?: string;
  description?: string;
  action?: string;
  onClick?: () => void;
  icon?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Empty className="empty-state">
      <EmptyHeader>
        <EmptyMedia variant="icon">{icon}</EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      {action && <Button onClick={onClick}>{action}</Button>}
      {children}
    </Empty>
  );
}
export function Loading({ label = "Carregando…" }: { label?: string }) {
  return (
    <div className="loading-state" role="status" aria-label="Carregando conteúdo">
      <span>
        <Loader2 className="spin" size={18} /> {label}
      </span>
      <Skeleton className="h-12 w-2/3" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-20 w-full" />
    </div>
  );
}
export function Avatar({
  name = "Helena Duarte",
  size = "",
  src,
}: {
  name?: string;
  size?: string;
  src?: string;
}) {
  return (
    <span className={`avatar ${size}`} aria-label={name}>
      {src ? (
        <img
          src={src}
          alt=""
          style={{ width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover" }}
        />
      ) : (
        name
          .split(" ")
          .slice(0, 2)
          .map((s) => s[0])
          .join("")
      )}
    </span>
  );
}
export function ClientGlimpse({
  name,
  detail,
  avatar,
}: {
  name: string;
  detail: string;
  avatar?: string;
}) {
  return (
    <div className="glimpse-card">
      <div className="glimpse-head">
        <Avatar name={name} src={avatar} />
        <div>
          <strong>{name}</strong>
          <small>{detail}</small>
        </div>
      </div>
      <span className="eyebrow">PROPOSTA · VERSÃO 1</span>
      <h3>Ensaio de marca</h3>
      <div className="glimpse-lines">
        <i />
        <i />
        <i />
      </div>
      <span className="mini-button">Assinar contrato</span>
    </div>
  );
}

export function FileRow({
  name = "Contrato — Clara e Miguel.pdf",
  meta = "PDF · 248 KB",
  href,
  onClick,
  onRemove,
}: {
  name?: string;
  meta?: string;
  href?: string;
  onClick?: () => void;
  onRemove?: () => void;
}) {
  return (
    <div className="file-row">
      <span className="file-icon">
        <FileText size={22} />
      </span>
      <div>
        <strong title={name}>{name}</strong>
        <small>{meta}</small>
      </div>
      {href && (
        <Button asChild variant="ghost" size="icon">
          <a href={href} aria-label={`Baixar ${name}`}>
            <Download size={18} />
          </a>
        </Button>
      )}
      {onClick && (
        <Button variant="ghost" size="icon" aria-label={`Abrir ${name}`} onClick={onClick}>
          <Download size={18} />
        </Button>
      )}
      {onRemove && (
        <Button variant="ghost" aria-label={`Remover ${name}`} onClick={onRemove}>
          Remover
        </Button>
      )}
    </div>
  );
}
export function UploadBox({
  onFiles,
  title = "Escolher arquivos",
  hint = "PDF, JPG, PNG ou ZIP · até 20 MB por arquivo",
  accept = ".pdf,.jpg,.jpeg,.png,.zip",
  multiple = true,
  compact = false,
}: {
  onFiles?: (files: File[]) => void;
  title?: string;
  hint?: string;
  accept?: string;
  multiple?: boolean;
  compact?: boolean;
}) {
  const id = useId();
  return (
    <label htmlFor={id} className={`upload-box ${compact ? "compact" : ""}`}>
      <Upload size={compact ? 18 : 24} />
      <strong>{title}</strong>
      <span>{hint}</span>
      <input
        id={id}
        type="file"
        multiple={multiple}
        accept={accept}
        onChange={(e) => onFiles?.(Array.from(e.target.files || []))}
      />
    </label>
  );
}
export function Timeline({ events }: { events: { title: string; author: string; at: string }[] }) {
  return (
    <ol className="timeline" aria-label="Linha do tempo">
      {events.map((event, i) => (
        <li key={`${i}-${event.at}`}>
          <span className="timeline-node" />
          <div>
            <strong>{event.title}</strong>
            <p>
              {event.author} · {dateTime(event.at)}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
export function Logo({ inverse = false }: { inverse?: boolean }) {
  return (
    <span className={`logo ${inverse ? "inverse" : ""}`}>
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <path
          d="M7 29V7h11a7 7 0 0 1 0 14h-5M29 7v16a6 6 0 0 1-6 6h-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.2"
        />
      </svg>
      <span>
        PJ <strong>Suite</strong>
      </span>
    </span>
  );
}
