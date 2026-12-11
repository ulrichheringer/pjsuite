import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { jsonResponse, mockFetch, renderAt } from "@/test-utils";

afterEach(() => vi.unstubAllGlobals());

const profile = {
  name: "Helena Prado",
  businessName: "",
  contactEmail: "",
  phone: "",
  area: "",
  city: "",
  bio: "",
  hasAvatar: false,
};

test("onboarding collects the profile in steps, teaches the flow and lands on the home", async () => {
  const spy = mockFetch((path, init) => {
    if (path === "/api/profile" && init?.method === "PUT") return jsonResponse(204);
    if (path === "/api/profile") return jsonResponse(200, profile);
    if (path === "/api/plans") return jsonResponse(200, { trialDays: 14, plans: [] });
    if (path === "/api/onboarding") return jsonResponse(204);
    if (path === "/api/me")
      return jsonResponse(200, { name: "Helena", email: "h@x.com", admin: false, onboarded: true });
    if (path === "/api/notifications") return jsonResponse(200, { unread: 0, items: [] });
    return jsonResponse(200, []);
  });
  const router = renderAt("/boas-vindas");
  expect(await screen.findByText("Que bom ter você aqui, Helena.")).toBeInTheDocument();
  expect(screen.getByText(/14 dias do Pro/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: /Vamos lá/ }));

  await userEvent.click(screen.getByRole("radio", { name: "Fotografia" }));
  await userEvent.type(
    await screen.findByLabelText("Nome profissional ou do estúdio"),
    "Estúdio Prado",
  );
  expect(screen.getByLabelText("Prévia do link do cliente")).toHaveTextContent("Estúdio Prado");
  await userEvent.click(screen.getByRole("button", { name: /Continuar/ }));

  expect(await screen.findByRole("tablist", { name: "Passos do fluxo" })).toBeInTheDocument();
  for (let i = 0; i < 4; i++)
    await userEvent.click(screen.getByRole("button", { name: /Próximo/ }));
  await userEvent.click(screen.getByRole("button", { name: /Entendi/ }));

  await userEvent.click(await screen.findByRole("button", { name: /tour rápido/ }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/inicio"));
  const saved = spy.mock.calls.findLast(([p, i]) => p === "/api/profile" && i?.method === "PUT");
  expect(JSON.parse(String(saved?.[1]?.body))).toMatchObject({
    area: "Fotografia",
    businessName: "Estúdio Prado",
  });
  expect(spy.mock.calls.some(([p]) => p === "/api/onboarding")).toBe(true);
  expect(await screen.findByRole("dialog", { name: "Seu espaço de trabalho" })).toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
