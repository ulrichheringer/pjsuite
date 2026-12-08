import type { ClientInput, FieldErrors } from "@/api";
import { phoneMask } from "@/format";
import { Field } from "@/ui";

export const emptyClient: ClientInput = { name: "", email: "", phone: "", company: "", notes: "" };

export function ClientFields({
  value,
  errors,
  disabled = false,
  onChange,
}: {
  value: ClientInput;
  errors: FieldErrors;
  disabled?: boolean;
  onChange: (value: ClientInput) => void;
}) {
  const set = (key: keyof ClientInput) => (next: string) => onChange({ ...value, [key]: next });
  return (
    <>
      <div className="two-col">
        <Field
          label="Nome"
          value={value.name}
          onChange={set("name")}
          error={errors.name}
          disabled={disabled}
          required
        />
        <Field
          label="E-mail"
          type="email"
          placeholder="cliente@exemplo.com"
          value={value.email}
          onChange={set("email")}
          error={errors.email}
          disabled={disabled}
        />
        <Field
          label="Telefone"
          type="tel"
          inputMode="tel"
          placeholder="(11) 98765-4321"
          mask={phoneMask}
          value={value.phone}
          onChange={set("phone")}
          disabled={disabled}
        />
        <Field
          label="Empresa"
          placeholder="Opcional"
          value={value.company}
          onChange={set("company")}
          disabled={disabled}
        />
      </div>
      <Field
        label="Observações internas"
        hint="Só você vê. Não aparece para o cliente."
        value={value.notes}
        onChange={set("notes")}
        disabled={disabled}
        area
      />
    </>
  );
}
