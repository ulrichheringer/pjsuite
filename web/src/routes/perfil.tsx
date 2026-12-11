import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  areas,
  getProfile,
  saveProfile,
  uploadAvatar,
  type FieldErrors,
  type ProfileInput,
} from "@/api";
import { phoneMask } from "@/format";
import {
  Avatar,
  Banner,
  Button,
  Choice,
  ClientGlimpse,
  Field,
  Loading,
  PageHeading,
  UploadBox,
} from "@/ui";

export const Route = createFileRoute("/perfil")({ component: ProfilePage });

const avatarErrors: Record<number, string> = {
  413: "A imagem deve ter até 2 MB.",
  415: "Use uma imagem PNG, JPG ou WebP.",
};

function ProfilePage() {
  const navigate = useNavigate();
  const [form, setForm] = useState<ProfileInput>();
  const [avatarVersion, setAvatarVersion] = useState<number | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [avatarError, setAvatarError] = useState<string>();
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    getProfile().then((outcome) => {
      if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
      if (outcome.kind !== "ok") return setFailed(true);
      const { hasAvatar, ...profile } = outcome.value;
      setForm({ ...profile, area: profile.area || areas[0] });
      setAvatarVersion(hasAvatar ? 0 : null);
    });
  }, [navigate]);

  if (!form) {
    return (
      <>
        {failed ? (
          <Banner title="Não foi possível carregar o perfil." tone="danger">
            Tente novamente em instantes.
          </Banner>
        ) : (
          <Loading />
        )}
      </>
    );
  }

  const set = (key: keyof ProfileInput) => (value: string) => {
    setSaved(false);
    setForm({ ...form, [key]: value });
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setPending(true);
    const outcome = await saveProfile(form);
    setPending(false);
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    setErrors(outcome.kind === "invalid" ? outcome.errors : {});
    setFailed(outcome.kind === "failed");
    setSaved(outcome.kind === "ok");
  }

  async function upload([file]: File[]) {
    if (!file) return;
    const outcome = await uploadAvatar(file);
    if (outcome.kind === "unauthorized") return navigate({ to: "/entrar" });
    if (outcome.kind === "ok") {
      setAvatarError(undefined);
      return setAvatarVersion(Date.now());
    }
    setAvatarError(
      (outcome.kind === "invalid" || outcome.kind === "failed") && avatarErrors[outcome.status]
        ? avatarErrors[outcome.status]
        : "Não foi possível enviar a foto.",
    );
  }

  return (
    <>
      <PageHeading
        eyebrow="PERFIL PROFISSIONAL"
        title="Um perfil com a sua assinatura."
        description="Esses dados apresentam você nos projetos e contratos."
      />
      {failed && (
        <Banner title="Não foi possível concluir." tone="danger">
          Seus dados foram mantidos. Confira os campos e tente novamente.
        </Banner>
      )}
      {saved && <Banner title="Perfil salvo." tone="success" />}
      <div className="page-split">
        <form className="form-surface" onSubmit={submit} noValidate>
          <div className="profile-banner">
            <Avatar
              size="large"
              name={form.name}
              src={avatarVersion === null ? undefined : `/api/profile/avatar?v=${avatarVersion}`}
            />
            <div>
              <h3>{form.name}</h3>
              <p>Seu nome acompanha cada projeto.</p>
            </div>
            <UploadBox
              title={avatarVersion === null ? "Enviar foto" : "Trocar foto"}
              hint="PNG, JPG ou WebP · até 2 MB"
              accept="image/png,image/jpeg,image/webp"
              multiple={false}
              compact
              onFiles={upload}
            />
          </div>
          {avatarError && (
            <Banner title="Foto não enviada." tone="danger">
              {avatarError}
            </Banner>
          )}
          <div className="two-col">
            <Field
              label="Nome profissional"
              value={form.name}
              onChange={set("name")}
              error={errors.name}
              required
            />
            <Field
              label="Nome do negócio"
              value={form.businessName}
              onChange={set("businessName")}
            />
            <Field
              label="E-mail de contato"
              type="email"
              value={form.contactEmail}
              onChange={set("contactEmail")}
              error={errors.contactEmail}
              required
            />
            <Field
              label="Telefone"
              type="tel"
              inputMode="tel"
              placeholder="(11) 98765-4321"
              mask={phoneMask}
              value={form.phone}
              onChange={set("phone")}
            />
            <Choice
              label="Área de atuação"
              options={areas}
              value={form.area}
              onChange={set("area")}
            />
            <Field
              label="Cidade"
              placeholder="São Paulo, SP"
              value={form.city}
              onChange={set("city")}
            />
          </div>
          <Field
            label="Apresentação curta"
            hint="Aparece para o cliente junto com o projeto."
            value={form.bio}
            onChange={set("bio")}
            area
          />
          <div className="form-actions">
            <Button type="submit" disabled={pending}>
              {pending ? "Salvando…" : "Salvar perfil"}
            </Button>
          </div>
        </form>
        <aside className="page-aside">
          <section className="aside-card" aria-labelledby="glimpse-title">
            <h2 id="glimpse-title">Como o cliente vê você</h2>
            <p>Nome, área e cidade aparecem no topo do link que o cliente recebe.</p>
            <ClientGlimpse
              name={form.businessName || form.name}
              detail={[form.area, form.city].filter(Boolean).join(" · ")}
              avatar={avatarVersion === null ? undefined : `/api/profile/avatar?v=${avatarVersion}`}
            />
          </section>
        </aside>
      </div>
    </>
  );
}
