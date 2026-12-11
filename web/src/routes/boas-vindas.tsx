import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Camera, Check, Clapperboard, PenTool, Palette } from "lucide-react";
import {
  areas,
  completeOnboarding,
  getProfile,
  getPublicPlans,
  saveProfile,
  type ProfileInput,
} from "@/api";
import { FlowVisual, flow, flowLabels } from "@/flow";
import { phoneMask } from "@/format";
import { requestTour } from "@/tour";
import { Avatar, Button, Field, Loading, Logo } from "@/ui";
import "@/landing.css";

export const Route = createFileRoute("/boas-vindas")({ component: Welcome });

const areaIcons = [Camera, PenTool, Clapperboard, Palette];

const tutorial = [
  "Cadastre o cliente e crie o projeto. Organize em etapas com prazos e tarefas, e defina o plano de pagamento com entrada e parcelas. Tudo fica em rascunho até você decidir enviar.",
  "Ao finalizar, o PJ Suite gera a versão 1 do contrato a partir da proposta. Se o cliente pedir mudança, você ajusta e cria uma nova versão. As anteriores ficam preservadas.",
  "Você envia um link único. O cliente revisa, pede alteração ou assina só com nome e e-mail, sem criar conta e sem senha. Você recebe um aviso na hora.",
  "Depois da assinatura, você marca etapas e tarefas como concluídas e o cliente acompanha pelo mesmo link. Notas e tarefas internas nunca aparecem para ele.",
  "Publique os arquivos de entrega. O cliente aprova ou pede ajuste, e cada decisão fica no histórico com data e autoria.",
];

const sections = ["Você", "Seu negócio", "Como funciona", "Pronto"];

function Welcome() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<ProfileInput>();
  const [step, setStep] = useState(0);
  const [lesson, setLesson] = useState(0);
  const [trialDays, setTrialDays] = useState(14);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    getProfile().then((outcome) => {
      if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
      if (outcome.kind !== "ok") return;
      const { hasAvatar: _, ...p } = outcome.value;
      setProfile(p);
    });
    getPublicPlans().then(
      (outcome) => outcome.kind === "ok" && setTrialDays(outcome.value.trialDays),
    );
  }, [navigate]);

  if (!profile) {
    return (
      <div className="product onboarding-page">
        <Loading />
      </div>
    );
  }

  const set = (patch: Partial<ProfileInput>) => setProfile({ ...profile, ...patch });
  const firstName = profile.name.split(" ")[0];

  async function persist() {
    if (!profile) return;
    setPending(true);
    await saveProfile(profile);
    setPending(false);
  }

  async function finish(tour: boolean) {
    setPending(true);
    await persist();
    await completeOnboarding();
    if (tour) requestTour();
    navigate({ to: "/inicio" });
  }

  async function next(e?: FormEvent) {
    e?.preventDefault();
    if (step === 2) await persist();
    if (step === 3 && lesson < flow.length - 1) return setLesson(lesson + 1);
    setStep(step + 1);
  }

  function back() {
    if (step === 3 && lesson > 0) return setLesson(lesson - 1);
    setStep(step - 1);
  }

  const section = step - 1;

  return (
    <div className="product onboarding-page">
      <header className="onboarding-top">
        <Logo />
        {step > 0 && (
          <ol className="onboarding-progress" aria-label="Etapas">
            {sections.map((label, i) => (
              <li
                key={label}
                data-state={i < section ? "done" : i === section ? "current" : "upcoming"}
                aria-current={i === section ? "step" : undefined}
              >
                <i />
                <span>{label}</span>
              </li>
            ))}
          </ol>
        )}
        <button type="button" className="onboarding-skip" onClick={() => finish(false)}>
          Pular por agora
        </button>
      </header>

      <form className="onboarding-stage" onSubmit={next} key={step}>
        {step === 0 && (
          <div className="onboarding-card onboarding-hello">
            <h1>Que bom ter você aqui, {firstName}.</h1>
            <p>
              Em dois minutos deixamos seu espaço pronto e mostramos como levar um projeto do
              combinado à entrega.
            </p>
            <ul className="onboarding-promise">
              <li>
                <Check size={16} /> Conte um pouco sobre o seu trabalho
              </li>
              <li>
                <Check size={16} /> Veja o fluxo completo em 5 passos
              </li>
              <li>
                <Check size={16} /> Comece com {trialDays} dias do Pro, grátis
              </li>
            </ul>
            <Button type="submit" size="lg" autoFocus>
              Vamos lá
              <ArrowRight />
            </Button>
          </div>
        )}

        {step === 1 && (
          <div className="onboarding-card">
            <span className="onboarding-count">1 de 4</span>
            <h1>Qual é a sua área?</h1>
            <p>Usamos isso para sugerir etapas e textos que fazem sentido para você.</p>
            <div className="area-tiles" role="radiogroup" aria-label="Área de atuação">
              {areas.map((area, i) => {
                const Icon = areaIcons[i] ?? Palette;
                return (
                  <button
                    key={area}
                    type="button"
                    role="radio"
                    aria-checked={profile.area === area}
                    className="area-tile"
                    onClick={() => {
                      set({ area });
                      setStep(2);
                    }}
                  >
                    <Icon size={22} />
                    {area}
                  </button>
                );
              })}
            </div>
            <Field
              label="Como você quer ser chamado?"
              value={profile.name}
              onChange={(v) => set({ name: v })}
            />
            <Nav onBack={back} disabled={!profile.area || !profile.name.trim()} />
          </div>
        )}

        {step === 2 && (
          <div className="onboarding-split">
            <div className="onboarding-card">
              <span className="onboarding-count">2 de 4</span>
              <h1>Como seu cliente vai ver você</h1>
              <p>
                Esses dados aparecem no link que o cliente recebe. Você pode mudar depois no perfil.
              </p>
              <Field
                label="Nome profissional ou do estúdio"
                placeholder={profile.name}
                value={profile.businessName}
                onChange={(v) => set({ businessName: v })}
                autoComplete="organization"
              />
              <div className="two-col">
                <Field
                  label="WhatsApp"
                  value={profile.phone}
                  onChange={(v) => set({ phone: v })}
                  mask={phoneMask}
                  inputMode="tel"
                  placeholder="(11) 98765-4321"
                />
                <Field
                  label="Cidade"
                  value={profile.city}
                  onChange={(v) => set({ city: v })}
                  placeholder="São Paulo, SP"
                />
              </div>
              <Nav onBack={back} pending={pending} />
            </div>
            <aside className="client-glimpse" aria-label="Prévia do link do cliente">
              <span className="eyebrow">PRÉVIA DO LINK DO CLIENTE</span>
              <div className="glimpse-card">
                <div className="glimpse-head">
                  <Avatar name={profile.businessName || profile.name} />
                  <div>
                    <strong>{profile.businessName || profile.name}</strong>
                    <small>{[profile.area, profile.city].filter(Boolean).join(" · ")}</small>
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
            </aside>
          </div>
        )}

        {step === 3 && (
          <div className="onboarding-card onboarding-tutorial">
            <span className="onboarding-count">3 de 4 · Passo {lesson + 1} de 5</span>
            <h1>{flow[lesson]!.title}</h1>
            <div className="tutorial-tabs" role="tablist" aria-label="Passos do fluxo">
              {flowLabels.map((label, i) => (
                <button
                  key={label}
                  type="button"
                  role="tab"
                  aria-selected={i === lesson}
                  data-state={i < lesson ? "done" : i === lesson ? "current" : "upcoming"}
                  onClick={() => setLesson(i)}
                >
                  <span>{i < lesson ? <Check size={12} /> : i + 1}</span>
                  {label}
                </button>
              ))}
            </div>
            <div className="tutorial-body" key={lesson}>
              <p>{tutorial[lesson]}</p>
              <div className="tutorial-visual" aria-hidden="true">
                <FlowVisual at={lesson} />
              </div>
            </div>
            <Nav
              onBack={back}
              label={lesson < flow.length - 1 ? `Próximo: ${flowLabels[lesson + 1]}` : "Entendi"}
            />
          </div>
        )}

        {step === 4 && (
          <div className="onboarding-card onboarding-hello">
            <span className="onboarding-badge success">
              <Check size={24} />
            </span>
            <span className="onboarding-count">4 de 4</span>
            <h1>Tudo pronto, {firstName}!</h1>
            <p>
              Seu teste grátis do Pro vale por {trialDays} dias, com tudo liberado. Não pedimos
              cartão e nada é cobrado automaticamente.
            </p>
            <div className="next-moves">
              <div>
                <strong>1</strong>
                <span>Cadastre um cliente</span>
              </div>
              <div>
                <strong>2</strong>
                <span>Monte o primeiro projeto</span>
              </div>
              <div>
                <strong>3</strong>
                <span>Envie o link para assinar</span>
              </div>
            </div>
            <div className="onboarding-actions">
              <Button type="button" size="lg" disabled={pending} onClick={() => finish(true)}>
                Ir para o início com um tour rápido
                <ArrowRight />
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={pending}
                onClick={() => finish(false)}
              >
                Ir direto para o início
              </Button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}

function Nav({
  onBack,
  label = "Continuar",
  disabled = false,
  pending = false,
}: {
  onBack: () => void;
  label?: string;
  disabled?: boolean;
  pending?: boolean;
}) {
  return (
    <div className="onboarding-nav">
      <Button type="button" variant="ghost" onClick={onBack}>
        <ArrowLeft />
        Voltar
      </Button>
      <Button type="submit" size="lg" disabled={disabled || pending}>
        {label}
        <ArrowRight />
      </Button>
    </div>
  );
}
