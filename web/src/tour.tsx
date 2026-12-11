import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { Button } from "@/ui";

const flag = "pjsuite:tour";

export function requestTour() {
  try {
    sessionStorage.setItem(flag, "1");
  } catch {
    return;
  }
}

export function takeTourRequest() {
  try {
    const asked = sessionStorage.getItem(flag) === "1";
    sessionStorage.removeItem(flag);
    return asked;
  } catch {
    return false;
  }
}

const steps = [
  {
    target: "",
    title: "Seu espaço de trabalho",
    text: "Um tour de um minuto pelos lugares que você vai usar todo dia. Use as setas do teclado ou os botões.",
  },
  {
    target: "nav-inicio",
    title: "Início",
    text: "Seu resumo do dia: o que precisa de você, projetos em andamento e os próximos passos sugeridos.",
  },
  {
    target: "nav-clientes",
    title: "Clientes",
    text: "Cadastre quem você atende e organize em etapas: recentes, em proposta e ativos.",
  },
  {
    target: "nav-projetos",
    title: "Projetos",
    text: "Cada projeto passa por montagem, contrato, envio, execução e entrega. As pílulas mostram em que etapa ele está.",
  },
  {
    target: "new-project",
    title: "Comece por aqui",
    text: "Crie um projeto, escolha o cliente e monte etapas, prazos e pagamento. Depois é só enviar o link.",
  },
  {
    target: "bell",
    title: "Avisos",
    text: "Quando o cliente vê, pede alteração, assina ou aprova uma entrega, você é avisado aqui.",
  },
  {
    target: "nav-plano",
    title: "Plano",
    text: "Acompanhe os dias de teste, o uso e escolha o plano quando quiser.",
  },
  {
    target: "profile",
    title: "Seu perfil",
    text: "Nome, contato e foto que aparecem para o cliente no link. Pronto, agora é com você!",
  },
];

type Box = { top: number; left: number; width: number; height: number };

function locate(target: string): Box | undefined {
  if (!target) return undefined;
  const el = [...document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`)].find(
    (e) => e.getClientRects().length > 0,
  );
  if (!el) return undefined;
  const r = el.getBoundingClientRect();
  if (!r.width || r.right < 0 || r.left > window.innerWidth) return undefined;
  const pad = 6;
  return {
    top: r.top - pad,
    left: r.left - pad,
    width: r.width + pad * 2,
    height: r.height + pad * 2,
  };
}

export function Tour({ onClose }: { onClose: () => void }) {
  const [at, setAt] = useState(0);
  const [box, setBox] = useState<Box>();
  const step = steps[at]!;
  const last = at === steps.length - 1;

  const measure = useCallback(() => setBox(locate(step.target)), [step.target]);

  useLayoutEffect(() => {
    document
      .querySelector(`[data-tour="${step.target}"]`)
      ?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    measure();
  }, [measure, step.target]);

  useEffect(() => {
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setAt((i) => Math.min(i + 1, steps.length - 1));
      if (e.key === "ArrowLeft") setAt((i) => Math.max(i - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [measure, onClose]);

  const cardWidth = 340;
  const placeRight = box && box.left + box.width + cardWidth + 24 < window.innerWidth;
  const style = !box
    ? undefined
    : placeRight
      ? {
          top: Math.max(16, Math.min(box.top, window.innerHeight - 260)),
          left: box.left + box.width + 16,
        }
      : {
          top: Math.min(box.top + box.height + 12, window.innerHeight - 260),
          left: Math.max(
            16,
            Math.min(box.left + box.width - cardWidth, window.innerWidth - cardWidth - 16),
          ),
        };

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {box ? (
        <div className="tour-hole" style={box} />
      ) : (
        <div className="tour-shade" onClick={onClose} />
      )}
      <div className="tour-card" data-floating={!!box} style={style}>
        <header>
          <span>
            {at + 1} de {steps.length}
          </span>
          <button type="button" onClick={onClose} aria-label="Fechar tour">
            <X size={16} />
          </button>
        </header>
        <h2 id="tour-title">{step.title}</h2>
        <p>{step.text}</p>
        <div className="tour-dots" aria-hidden="true">
          {steps.map((s, i) => (
            <i key={s.title} data-active={i === at} />
          ))}
        </div>
        <footer>
          {at > 0 ? (
            <Button variant="ghost" size="sm" onClick={() => setAt(at - 1)}>
              <ArrowLeft />
              Voltar
            </Button>
          ) : (
            <Button variant="ghost" size="sm" onClick={onClose}>
              Pular
            </Button>
          )}
          <Button size="sm" onClick={() => (last ? onClose() : setAt(at + 1))} autoFocus>
            {last ? "Concluir" : at === 0 ? "Começar" : "Próximo"}
            {!last && <ArrowRight />}
          </Button>
        </footer>
      </div>
    </div>
  );
}
