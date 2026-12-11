export const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

const digits = (text: string) => text.replace(/\D/g, "");

export function phoneMask(text: string) {
  const d = digits(text).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  const rest = d.slice(2);
  const head = rest.length > 8 ? rest.slice(0, 5) : rest.slice(0, 4);
  const tail = rest.slice(head.length);
  return `(${d.slice(0, 2)}) ${head}${tail ? `-${tail}` : ""}`;
}

export function amountMask(text: string) {
  const [int = "", ...rest] = text.replace(/[^\d,]/g, "").split(",");
  const whole = int.replace(/^0+(?=\d)/, "").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return rest.length ? `${whole || "0"},${rest.join("").slice(0, 2)}` : whole;
}

export const parseAmount = (text: string) => {
  const cents = Math.round(Number(text.replace(/\./g, "").replace(",", ".")) * 100);
  return Number.isNaN(cents) ? undefined : cents;
};

export const amountText = (cents: number) =>
  amountMask(cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2).replace(".", ","));

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

export const date = (iso: string) => new Date(iso).toLocaleDateString("pt-BR");

export const bytes = (n: number) =>
  n >= 1 << 30
    ? `${(n / (1 << 30)).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} GB`
    : `${Math.round(n / (1 << 20)).toLocaleString("pt-BR")} MB`;

export const until = (iso: string) =>
  new Date(new Date(iso).getTime() - 1).toLocaleDateString("pt-BR");

export function taxIdMask(text: string) {
  const d = digits(text).slice(0, 14);
  if (d.length <= 11)
    return d
      .replace(/^(\d{3})(\d)/, "$1.$2")
      .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
      .replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
  return d
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d{1,2})$/, "$1-$2");
}

export const perMonth = (yearlyCents: number) => Math.round(yearlyCents / 12);
