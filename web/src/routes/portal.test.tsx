import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { jsonResponse, mockFetch, renderAt } from "@/test-utils";

afterEach(() => vi.unstubAllGlobals());

const content = {
  project: "Ensaio de marca",
  professional: { name: "Helena Duarte", company: "Helena Foto", email: "helena@example.com" },
  client: { name: "Ana Lima", email: "ana@example.com" },
  scope: { scope: "Retratos em estúdio", outcome: "Galeria publicada" },
  stages: [{ name: "Descoberta", timingKind: "deadline", timing: "Até 05 out" }],
  price: {
    priceCents: 150000,
    payments: [{ kind: "unico", percent: 100, trigger: "assinatura", due: "Na assinatura" }],
  },
};

const receipt = {
  name: "Ana Lima",
  email: "ana@example.com",
  version: 1,
  hash: "abc123",
  signedAt: "2026-10-18T12:00:00Z",
};

const portal = (status = "viewed", signature: unknown = null, progress?: unknown) => ({
  version: 1,
  status,
  completedAt: null,
  content,
  signature,
  progress,
});

const portalRoutes = (
  status: string,
  extra?: (path: string, init?: RequestInit) => Response | undefined,
) =>
  mockFetch((path, init) => {
    if (path === "/api/portal/TOK" && !init?.method) return jsonResponse(200, portal(status));
    return extra?.(path, init) ?? jsonResponse(500);
  });

test("review screen renders the visible blocks and the decision actions", async () => {
  portalRoutes("viewed");
  renderAt("/p/TOK");

  expect(await screen.findByRole("heading", { name: "Ensaio de marca" })).toBeVisible();
  expect(screen.getByText("Retratos em estúdio")).toBeVisible();
  expect(screen.getByText("Descoberta")).toBeVisible();
  expect(screen.getAllByText(/R\$\s*1\.500,00/)[0]).toBeVisible();
  expect(screen.queryByText("Arquivos do projeto")).toBeNull();
  expect(screen.getByRole("link", { name: /Solicitar alteração/ })).toHaveAttribute(
    "href",
    "/p/TOK/alteracao",
  );
  expect(screen.getByRole("link", { name: /Recusar/ })).toHaveAttribute("href", "/p/TOK/recusar");
});

test("a refused project shows no decision actions", async () => {
  portalRoutes("refused");
  renderAt("/p/TOK");

  expect(await screen.findByText("Você recusou este projeto.")).toBeVisible();
  expect(screen.queryByRole("link", { name: /Solicitar alteração/ })).toBeNull();
  expect(screen.queryByRole("link", { name: /Recusar/ })).toBeNull();
});

test("the review shows an error banner when loading fails", async () => {
  mockFetch(() => jsonResponse(500));
  renderAt("/p/TOK");

  expect(await screen.findByText("Não foi possível abrir o projeto.")).toBeVisible();
});

test("the change request form posts the message and confirms", async () => {
  const spy = portalRoutes("viewed", (path, init) => {
    if (path === "/api/portal/TOK/change" && init?.method === "POST") return jsonResponse(204);
  });
  renderAt("/p/TOK/alteracao");

  await userEvent.type(await screen.findByLabelText(/O que deve mudar/), "Trocar prazo");
  await userEvent.click(screen.getByRole("button", { name: /Enviar solicitação/ }));

  expect(await screen.findByText("Solicitação enviada.")).toBeVisible();
  const call = spy.mock.calls.find(([path]) => path === "/api/portal/TOK/change")!;
  expect(JSON.parse(String(call[1]?.body))).toEqual({ message: "Trocar prazo" });
});

test("the change request form shows the server error", async () => {
  portalRoutes("viewed", (path, init) => {
    if (path === "/api/portal/TOK/change" && init?.method === "POST")
      return jsonResponse(400, {
        errors: { message: "Descreva a alteração (até 4000 caracteres)." },
      });
  });
  renderAt("/p/TOK/alteracao");

  await userEvent.type(await screen.findByLabelText(/O que deve mudar/), "x");
  await userEvent.click(screen.getByRole("button", { name: /Enviar solicitação/ }));

  expect(await screen.findByText("Descreva a alteração (até 4000 caracteres).")).toBeVisible();
});

test("the refuse form confirms with an optional reason", async () => {
  const spy = portalRoutes("viewed", (path, init) => {
    if (path === "/api/portal/TOK/refuse" && init?.method === "POST") return jsonResponse(204);
  });
  renderAt("/p/TOK/recusar");

  await userEvent.type(await screen.findByLabelText(/Motivo/), "Fora do orçamento");
  await userEvent.click(screen.getByRole("button", { name: /Confirmar recusa/ }));

  expect(await screen.findByText("Recusa registrada.")).toBeVisible();
  const call = spy.mock.calls.find(([path]) => path === "/api/portal/TOK/refuse")!;
  expect(JSON.parse(String(call[1]?.body))).toEqual({ reason: "Fora do orçamento" });
});

test("a failed refuse shows an error and keeps the form", async () => {
  portalRoutes("viewed");
  renderAt("/p/TOK/recusar");

  await userEvent.click(await screen.findByRole("button", { name: /Confirmar recusa/ }));

  expect(await screen.findByText("Não foi possível registrar a recusa.")).toBeVisible();
  expect(screen.getByRole("button", { name: /Confirmar recusa/ })).toBeEnabled();
});

test.each(["/p/NOPE", "/p/NOPE/alteracao", "/p/NOPE/recusar"])(
  "%s shows the invalid link page without project data",
  async (path) => {
    mockFetch(() => jsonResponse(404, { error: "link_invalid" }));
    renderAt(path);

    expect(await screen.findByText("Link inválido")).toBeVisible();
    expect(screen.queryByText("Ensaio de marca")).toBeNull();
  },
);

test.each([
  ["/p/TOK/alteracao", "/api/portal/TOK/change", /Enviar solicitação/, /O que deve mudar/],
  ["/p/TOK/recusar", "/api/portal/TOK/refuse", /Confirmar recusa/, null],
])("%s shows the refused message on 409", async (route, endpoint, button, label) => {
  portalRoutes("viewed", (path, init) => {
    if (path === endpoint && init?.method === "POST")
      return jsonResponse(409, { errors: { status: "O contrato já foi recusado." } });
  });
  renderAt(route);

  if (label) await userEvent.type(await screen.findByLabelText(label), "x");
  await userEvent.click(await screen.findByRole("button", { name: button }));

  expect(await screen.findByText("Este projeto já foi recusado.")).toBeVisible();
});

test("the review offers to review and sign while the project is open", async () => {
  portalRoutes("viewed");
  renderAt("/p/TOK");

  expect(await screen.findByRole("link", { name: /Revisar e assinar/ })).toHaveAttribute(
    "href",
    "/p/TOK/assinar",
  );
});

test("a signed project shows the receipt and no decision actions", async () => {
  mockFetch(() =>
    jsonResponse(
      200,
      portal("signed", {
        name: "Ana Lima",
        email: "ana@example.com",
        version: 1,
        hash: "abc123",
        signedAt: "2026-10-18T12:00:00Z",
      }),
    ),
  );
  renderAt("/p/TOK");

  expect(await screen.findByText("Recibo demonstrativo")).toBeVisible();
  expect(screen.getByText(/Ana Lima · ana@example.com/)).toBeVisible();
  expect(screen.getByText(/abc123/)).toBeVisible();
  expect(screen.queryByRole("link", { name: /Revisar e assinar/ })).toBeNull();
  expect(screen.queryByRole("link", { name: /Solicitar alteração/ })).toBeNull();
});

test("a signed review links to the progress screen and an open one does not", async () => {
  portalRoutes("viewed");
  renderAt("/p/TOK");
  expect(await screen.findByRole("link", { name: /Revisar e assinar/ })).toBeVisible();
  expect(screen.queryByRole("link", { name: /Acompanhar projeto/ })).toBeNull();
  cleanup();

  mockFetch(() => jsonResponse(200, portal("signed", receipt)));
  renderAt("/p/TOK");
  expect(await screen.findByRole("link", { name: /Acompanhar projeto/ })).toHaveAttribute(
    "href",
    "/p/TOK/acompanhar",
  );
});

test("the progress screen lists the visible stages with their status", async () => {
  mockFetch(() =>
    jsonResponse(
      200,
      portal("signed", receipt, [
        { name: "Descoberta", status: "done" },
        { name: "Execução", status: "in_progress" },
        { name: "Entrega final", status: "pending" },
      ]),
    ),
  );
  renderAt("/p/TOK/acompanhar");

  expect(await screen.findByRole("heading", { name: "Acompanhar projeto" })).toBeVisible();
  const items = within(screen.getByRole("list", { name: "Etapas" })).getAllByRole("listitem");
  expect(items).toHaveLength(3);
  expect(items[0]).toHaveTextContent("Descoberta");
  expect(items[0]).toHaveTextContent("Concluído");
  expect(items[1]).toHaveTextContent("Execução");
  expect(items[1]).toHaveTextContent("Em execução");
  expect(items[2]).toHaveTextContent("Pendente");
});

test("the progress screen shows the empty state without visible stages", async () => {
  mockFetch(() => jsonResponse(200, portal("signed", receipt)));
  renderAt("/p/TOK/acompanhar");

  expect(await screen.findByText("Nenhuma etapa para acompanhar.")).toBeVisible();
});

test("the progress screen shows an error banner when loading fails", async () => {
  mockFetch(() => jsonResponse(500));
  renderAt("/p/TOK/acompanhar");

  expect(await screen.findByText("Não foi possível abrir o projeto.")).toBeVisible();
});

const deliveries = [
  {
    number: 2,
    title: "Ajustes finais",
    message: "Cores corrigidas.",
    publishedAt: "2026-10-20T12:00:00Z",
    response: null,
    files: [{ id: 9, name: "marca-v2.png", size: 3 * 1024 * 1024 }],
  },
  {
    number: 1,
    title: "Primeira entrega",
    message: "",
    publishedAt: "2026-10-18T12:00:00Z",
    response: {
      kind: "adjust",
      message: "Trocar a cor do logo.",
      createdAt: "2026-10-19T12:00:00Z",
    },
    files: [{ id: 4, name: "marca.pdf", size: 2048 }],
  },
];

test("the delivery screen lists published deliveries newest first with download links", async () => {
  mockFetch(() => jsonResponse(200, { ...portal("signed", receipt), deliveries }));
  renderAt("/p/TOK/entrega");

  expect(await screen.findByRole("heading", { name: "Ver entrega" })).toBeVisible();
  const titles = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
  expect(titles).toEqual(["Ajustes finais", "Primeira entrega"]);
  expect(screen.getByText("Cores corrigidas.")).toBeVisible();
  expect(screen.getByText("3,0 MB")).toBeVisible();
  expect(screen.getByRole("link", { name: "Baixar marca-v2.png" })).toHaveAttribute(
    "href",
    "/api/portal/TOK/deliveries/2/files/9",
  );
  expect(screen.getByRole("link", { name: "Baixar marca.pdf" })).toHaveAttribute(
    "href",
    "/api/portal/TOK/deliveries/1/files/4",
  );
});

test("the delivery screen shows the empty state without published deliveries", async () => {
  mockFetch(() => jsonResponse(200, { ...portal("signed", receipt), deliveries: [] }));
  renderAt("/p/TOK/entrega");

  expect(await screen.findByText("Nenhuma entrega publicada.")).toBeVisible();
});

test("the delivery screen shows an error banner when loading fails", async () => {
  mockFetch(() => jsonResponse(500));
  renderAt("/p/TOK/entrega");

  expect(await screen.findByText("Não foi possível abrir o projeto.")).toBeVisible();
});

test("progress links to the delivery only when one is published", async () => {
  mockFetch(() => jsonResponse(200, { ...portal("signed", receipt), deliveries }));
  renderAt("/p/TOK/acompanhar");
  expect(await screen.findByRole("link", { name: "Ver entrega" })).toHaveAttribute(
    "href",
    "/p/TOK/entrega",
  );
  cleanup();

  mockFetch(() => jsonResponse(200, { ...portal("signed", receipt), deliveries: [] }));
  renderAt("/p/TOK/acompanhar");
  expect(await screen.findByRole("heading", { name: "Acompanhar projeto" })).toBeVisible();
  expect(screen.queryByRole("link", { name: "Ver entrega" })).toBeNull();
});

test("the sign screen posts the signature and shows the receipt", async () => {
  const receipt = {
    name: "Ana Lima",
    email: "ana@example.com",
    version: 1,
    hash: "abc123",
    signedAt: "2026-10-18T12:00:00Z",
  };
  const spy = portalRoutes("viewed", (path, init) => {
    if (path === "/api/portal/TOK/sign" && init?.method === "POST")
      return jsonResponse(200, receipt);
  });
  renderAt("/p/TOK/assinar");

  await userEvent.type(await screen.findByLabelText(/Nome completo/), "Ana Lima");
  await userEvent.type(screen.getByLabelText(/E-mail/), "ana@example.com");
  await userEvent.click(screen.getByRole("checkbox"));
  await userEvent.click(screen.getByRole("button", { name: /Assinar/ }));

  expect(await screen.findByText("Recibo demonstrativo")).toBeVisible();
  const call = spy.mock.calls.find(([path]) => path === "/api/portal/TOK/sign")!;
  expect(JSON.parse(String(call[1]?.body))).toEqual({
    version: 1,
    name: "Ana Lima",
    email: "ana@example.com",
    consent: true,
  });
});

test("the sign screen shows the server validation errors", async () => {
  portalRoutes("viewed", (path, init) => {
    if (path === "/api/portal/TOK/sign" && init?.method === "POST")
      return jsonResponse(400, {
        errors: { email: "Confira o e-mail.", consent: "Confirme o aceite para assinar." },
      });
  });
  renderAt("/p/TOK/assinar");

  await userEvent.type(await screen.findByLabelText(/Nome completo/), "Ana Lima");
  await userEvent.type(screen.getByLabelText(/E-mail/), "ana@");
  await userEvent.click(screen.getByRole("button", { name: /Assinar/ }));

  expect(await screen.findByText("Confira o e-mail.")).toBeVisible();
  expect(screen.getByText("Confirme o aceite para assinar.")).toBeVisible();
});

test("the sign screen explains a stale version and a closed contract", async () => {
  let reply = jsonResponse(409, { error: "stale_version" });
  portalRoutes("viewed", (path, init) => {
    if (path === "/api/portal/TOK/sign" && init?.method === "POST") return reply;
  });
  renderAt("/p/TOK/assinar");

  await userEvent.type(await screen.findByLabelText(/Nome completo/), "Ana Lima");
  await userEvent.type(screen.getByLabelText(/E-mail/), "ana@example.com");
  await userEvent.click(screen.getByRole("checkbox"));
  await userEvent.click(screen.getByRole("button", { name: /Assinar/ }));
  expect(await screen.findByText("Uma nova versão foi publicada.")).toBeVisible();

  reply = jsonResponse(409, { errors: { status: "O contrato já foi recusado ou assinado." } });
  await userEvent.click(screen.getByRole("button", { name: /Assinar/ }));
  expect(await screen.findByText("Este contrato não pode mais ser assinado.")).toBeVisible();
});

test("after a stale version the sign screen loads the new version and retries with it", async () => {
  let loads = 0;
  const spy = mockFetch((path, init) => {
    if (path === "/api/portal/TOK" && !init?.method)
      return jsonResponse(200, { ...portal("viewed"), version: ++loads });
    if (path === "/api/portal/TOK/sign" && init?.method === "POST") {
      const { version } = JSON.parse(String(init.body));
      return version === 1
        ? jsonResponse(409, { error: "stale_version" })
        : jsonResponse(200, {
            name: "Ana Lima",
            email: "ana@example.com",
            version,
            hash: "abc",
            signedAt: "2026-10-18T12:00:00Z",
          });
    }
    return jsonResponse(500);
  });
  renderAt("/p/TOK/assinar");

  await userEvent.type(await screen.findByLabelText(/Nome completo/), "Ana Lima");
  await userEvent.type(screen.getByLabelText(/E-mail/), "ana@example.com");
  await userEvent.click(screen.getByRole("checkbox"));
  await userEvent.click(screen.getByRole("button", { name: /Assinar/ }));
  expect(await screen.findByText("Uma nova versão foi publicada.")).toBeVisible();
  expect(await screen.findByRole("heading", { name: "Assinar versão 2" })).toBeVisible();

  await userEvent.click(screen.getByRole("button", { name: /Assinar/ }));
  expect(await screen.findByText("Recibo demonstrativo")).toBeVisible();
  const versions = spy.mock.calls
    .filter(([path]) => path === "/api/portal/TOK/sign")
    .map(([, init]) => JSON.parse(String(init?.body)).version);
  expect(versions).toEqual([1, 2]);
});

test("the sign screen shows a banner when the server fails", async () => {
  portalRoutes("viewed");
  renderAt("/p/TOK/assinar");

  await userEvent.type(await screen.findByLabelText(/Nome completo/), "Ana Lima");
  await userEvent.type(screen.getByLabelText(/E-mail/), "ana@example.com");
  await userEvent.click(screen.getByRole("button", { name: /Assinar/ }));

  expect(await screen.findByText("Não foi possível assinar.")).toBeVisible();
});

const answered = (kind: string) =>
  deliveries.map((d, i) =>
    i === 0 ? { ...d, response: { kind, message: "", createdAt: "2026-10-21T12:00:00Z" } } : d,
  );

test("only the unanswered latest delivery offers adjust and approve", async () => {
  mockFetch(() => jsonResponse(200, { ...portal("signed", receipt), deliveries }));
  renderAt("/p/TOK/entrega");

  expect(await screen.findByRole("link", { name: "Solicitar ajuste" })).toHaveAttribute(
    "href",
    "/p/TOK/ajuste",
  );
  expect(screen.getByRole("link", { name: "Aprovar" })).toHaveAttribute("href", "/p/TOK/aprovar");
  expect(screen.getAllByRole("link", { name: "Solicitar ajuste" })).toHaveLength(1);
  expect(screen.getByText("Trocar a cor do logo.")).toBeVisible();
  cleanup();

  mockFetch(() =>
    jsonResponse(200, { ...portal("signed", receipt), deliveries: answered("approve") }),
  );
  renderAt("/p/TOK/entrega");
  expect(await screen.findByText("Entrega aprovada.")).toBeVisible();
  expect(screen.queryByRole("link", { name: "Aprovar" })).toBeNull();
  cleanup();

  mockFetch(() =>
    jsonResponse(200, {
      ...portal("signed", receipt),
      completedAt: "2026-10-22T12:00:00Z",
      deliveries,
    }),
  );
  renderAt("/p/TOK/entrega");
  expect(await screen.findByText("Projeto concluído.")).toBeVisible();
  expect(screen.queryByRole("link", { name: "Aprovar" })).toBeNull();
});

const deliveryRoutes = (extra: (path: string, init?: RequestInit) => Response | undefined) =>
  mockFetch((path, init) => {
    if (path === "/api/portal/TOK" && !init?.method)
      return jsonResponse(200, { ...portal("signed", receipt), deliveries });
    return extra(path, init) ?? jsonResponse(500);
  });

test("the adjust form posts the request against the latest delivery", async () => {
  const spy = deliveryRoutes((path, init) =>
    path === "/api/portal/TOK/deliveries/2/adjust" && init?.method === "POST"
      ? jsonResponse(204)
      : undefined,
  );
  renderAt("/p/TOK/ajuste");

  const summary = await screen.findByText("Entrega 2 · Ajustes finais");
  expect(summary.closest(".context-card")).not.toBeNull();
  await userEvent.type(screen.getByLabelText(/Qual ajuste/), "Aumentar o logo no topo.");
  await userEvent.click(screen.getByRole("button", { name: "Enviar pedido de ajuste" }));

  expect(await screen.findByText("Pedido de ajuste enviado.")).toBeVisible();
  const call = spy.mock.calls.find(([path]) => path === "/api/portal/TOK/deliveries/2/adjust")!;
  expect(JSON.parse(String(call[1]?.body))).toEqual({ message: "Aumentar o logo no topo." });
});

test("the adjust form shows the field error and the closed-delivery conflict", async () => {
  let status = 400;
  deliveryRoutes((path, init) =>
    path === "/api/portal/TOK/deliveries/2/adjust" && init?.method === "POST"
      ? jsonResponse(
          status,
          status === 400
            ? { errors: { message: "Descreva o ajuste (de 10 a 2000 caracteres)." } }
            : { errors: { delivery: "fechada" } },
        )
      : undefined,
  );
  renderAt("/p/TOK/ajuste");

  await userEvent.type(await screen.findByLabelText(/Qual ajuste/), "x");
  await userEvent.click(screen.getByRole("button", { name: "Enviar pedido de ajuste" }));
  expect(await screen.findByText("Descreva o ajuste (de 10 a 2000 caracteres).")).toBeVisible();

  status = 409;
  await userEvent.click(screen.getByRole("button", { name: "Enviar pedido de ajuste" }));
  expect(await screen.findByText("Esta entrega não aceita mais respostas.")).toBeVisible();
});

test("the adjust and approve screens have nothing to answer once the latest delivery is answered", async () => {
  mockFetch(() =>
    jsonResponse(200, { ...portal("signed", receipt), deliveries: answered("approve") }),
  );
  renderAt("/p/TOK/ajuste");
  expect(await screen.findByText("Esta entrega não aceita mais respostas.")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Enviar pedido de ajuste" })).toBeNull();
});

test("the approve screen requires the confirmation and shows the receipt", async () => {
  let confirmed = false;
  const spy = deliveryRoutes((path, init) => {
    if (path !== "/api/portal/TOK/deliveries/2/approve" || init?.method !== "POST")
      return undefined;
    confirmed = JSON.parse(String(init.body)).confirm === true;
    return confirmed
      ? jsonResponse(200, {
          approvedAt: "2026-10-21T12:00:00Z",
          number: 2,
          title: "Ajustes finais",
        })
      : jsonResponse(400, { errors: { confirm: "Confirme a aprovação." } });
  });
  renderAt("/p/TOK/aprovar");

  const summary = await screen.findByText("Entrega 2 · Ajustes finais");
  expect(summary.closest(".context-card")).not.toBeNull();

  await userEvent.click(await screen.findByRole("button", { name: "Aprovar entrega" }));
  expect(await screen.findByText("Confirme a aprovação.")).toBeVisible();

  await userEvent.click(screen.getByRole("checkbox"));
  await userEvent.click(screen.getByRole("button", { name: "Aprovar entrega" }));

  expect(await screen.findByText("Entrega aprovada.")).toBeVisible();
  expect(screen.getByText("Entrega 2 · Ajustes finais")).toBeVisible();
  expect(screen.getByText(/21\/10\/2026/)).toBeVisible();
  expect(
    spy.mock.calls.filter(([path]) => path === "/api/portal/TOK/deliveries/2/approve"),
  ).toHaveLength(2);
});
