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
      return jsonResponse(200, { name: "Helena", email: "h@x.com", admin: false });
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

test("plan page shows the trial, usage and asks for a plan", async () => {
  const state = planState();
  const spy = routes(state, (path, init) => {
    if (path === "/api/plan/request" && init?.method === "POST") {
      state.request = {
        plan: "pro",
        planName: "Pro",
        billing: "year",
        createdAt: new Date().toISOString(),
      };
      return jsonResponse(204);
    }
  });
  renderAt("/plano");
  expect(await screen.findByText("Teste")).toBeInTheDocument();
  expect(screen.getByText(/Válido até/)).toBeInTheDocument();
  expect(screen.getByText("300 MB de 50 GB")).toBeInTheDocument();

  await userEvent.click(screen.getByRole("radio", { name: /Anual/ }));
  expect(screen.getByText(/790,00/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Quero o Pro" }));
  expect(await screen.findByText("Pedido recebido.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Pedido enviado" })).toBeDisabled();
  const body = spy.mock.calls.find(([p]) => p === "/api/plan/request")?.[1]?.body;
  expect(JSON.parse(String(body))).toEqual({ plan: "pro", billing: "year" });
});

test("coupon errors show on the field", async () => {
  routes(planState(), (path) =>
    path === "/api/plan/redeem"
      ? jsonResponse(400, { errors: { code: "Cupom inválido ou expirado." } })
      : undefined,
  );
  renderAt("/plano");
  await userEvent.type(await screen.findByLabelText("Tem um cupom?"), "nada");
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
