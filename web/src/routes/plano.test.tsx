import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { jsonResponse, mockFetch, renderAt } from "@/test-utils";
import type { PlanState } from "@/api";

afterEach(() => vi.unstubAllGlobals());

const solo = {
  id: 1,
  code: "solo",
  name: "Solo",
  monthlyCents: 3900,
  yearlyCents: 39000,
  maxProjects: 5,
  storageMb: 5120,
  branding: true,
};
const pro = {
  ...solo,
  id: 2,
  code: "pro",
  name: "Pro",
  monthlyCents: 7900,
  yearlyCents: 79000,
  maxProjects: 0,
  storageMb: 51200,
  branding: false,
};

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

function planState(access: Partial<PlanState["access"]> = {}): PlanState {
  return {
    access: { plan: pro, kind: "trial", billing: null, endsAt: inDays(2), ...access },
    usage: { projects: 3, storageBytes: 300 << 20 },
    plans: [solo, pro],
    request: null,
    trialDays: 14,
  };
}

function routes(
  state: PlanState,
  extra?: (path: string, init?: RequestInit) => Response | undefined,
) {
  return mockFetch((path, init) => {
    const handled = extra?.(path, init);
    if (handled) return handled;
    if (path === "/api/plan") return jsonResponse(200, state);
    if (path === "/api/me")
      return jsonResponse(200, { name: "Helena", email: "h@x.com", admin: false, onboarded: true });
    if (path === "/api/profile")
      return jsonResponse(200, {
        name: "Helena",
        businessName: "",
        contactEmail: "",
        phone: "",
        area: "",
        city: "",
        bio: "",
        hasAvatar: false,
      });
    if (path === "/api/notifications") return jsonResponse(200, { unread: 0, items: [] });
    return jsonResponse(500);
  });
}

test("plan page shows the trial countdown and links each plan to checkout", async () => {
  routes(planState());
  renderAt("/plano");
  expect(await screen.findByText(/Teste grátis do Pro/)).toBeInTheDocument();
  expect(screen.getByText(/Faltam 2 dias/)).toBeInTheDocument();
  expect(screen.getByRole("progressbar", { name: "Dias de teste restantes" })).toHaveAttribute(
    "aria-valuenow",
    "2",
  );
  expect(screen.getByText("300 MB de 50 GB")).toBeInTheDocument();
  expect(screen.queryByText(/meses grátis/)).not.toBeInTheDocument();

  await userEvent.click(screen.getByRole("radio", { name: "Anual" }));
  expect(screen.getByRole("link", { name: /Assinar Pro · R\$\s790,00/ })).toHaveAttribute(
    "href",
    "/plano/assinar?plano=pro&ciclo=year",
  );
});

test("checkout prefills, validates on the server and confirms the order", async () => {
  const state = planState();
  let attempts = 0;
  const spy = routes(state, (path, init) => {
    if (path !== "/api/plan/request" || init?.method !== "POST") return;
    attempts++;
    if (attempts === 1) return jsonResponse(400, { errors: { taxId: "CPF ou CNPJ inválido." } });
    return jsonResponse(204);
  });
  renderAt("/plano/assinar?plano=pro&ciclo=year");
  const name = await screen.findByLabelText(/Nome ou razão social/);
  expect(name).toHaveValue("Helena");
  expect(screen.getByLabelText(/E-mail para cobrança/)).toHaveValue("h@x.com");
  expect(screen.getByRole("radio", { name: /Anual/ })).toHaveAttribute("aria-checked", "true");
  expect(screen.getByText("Pago hoje").nextSibling).toHaveTextContent("R$ 0,00");

  await userEvent.type(screen.getByLabelText(/CPF ou CNPJ/), "11222333000181");
  expect(screen.getByLabelText(/CPF ou CNPJ/)).toHaveValue("11.222.333/0001-81");
  await userEvent.click(screen.getByRole("radio", { name: /Boleto/ }));
  await userEvent.click(screen.getByRole("button", { name: "Confirmar pedido" }));
  expect(await screen.findByText("CPF ou CNPJ inválido.")).toBeInTheDocument();

  await userEvent.click(screen.getByRole("button", { name: "Confirmar pedido" }));
  expect(await screen.findByText("Pedido confirmado!")).toBeInTheDocument();
  expect(screen.getByText(/Enviada para h@x.com/)).toBeInTheDocument();
  const body = spy.mock.calls.findLast(([p]) => p === "/api/plan/request")?.[1]?.body;
  expect(JSON.parse(String(body))).toEqual({
    plan: "pro",
    billing: "year",
    payerName: "Helena",
    taxId: "11.222.333/0001-81",
    billingEmail: "h@x.com",
    paymentMethod: "boleto",
  });
});

test("coupon errors show on the field", async () => {
  routes(planState(), (path) =>
    path === "/api/plan/redeem"
      ? jsonResponse(400, { errors: { code: "Cupom inválido ou expirado." } })
      : undefined,
  );
  renderAt("/plano");
  await userEvent.click(await screen.findByRole("button", { name: "Tenho um cupom" }));
  await userEvent.type(screen.getByLabelText("Código do cupom"), "nada");
  await userEvent.click(screen.getByRole("button", { name: "Aplicar" }));
  expect(await screen.findByText("Cupom inválido ou expirado.")).toBeInTheDocument();
});

test("expired accounts see the notice and a blocked action opens the plan dialog", async () => {
  routes(planState({ plan: null, kind: "expired", endsAt: null }), (path) =>
    path === "/api/clients"
      ? jsonResponse(200, [])
      : path === "/api/projects"
        ? jsonResponse(200, [])
        : undefined,
  );
  renderAt("/inicio");
  expect(await screen.findByText("Seu acesso venceu.")).toBeInTheDocument();
  window.dispatchEvent(
    new CustomEvent("pjsuite:plan-required", {
      detail: "Seu acesso venceu. Escolha um plano para voltar a editar.",
    }),
  );
  expect(await screen.findByRole("alertdialog")).toHaveTextContent(
    "Escolha um plano para voltar a editar.",
  );
});
