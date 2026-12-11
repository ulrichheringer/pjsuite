import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Button, Logo } from "@/ui";
import "@/landing.css";

const sections = [
  { id: "fluxo", label: "Como funciona" },
  { id: "recursos", label: "Recursos" },
  { id: "precos", label: "Preços" },
  { id: "duvidas", label: "Dúvidas" },
];

function scrollToSection(id: string) {
  const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  const target = id ? document.getElementById(id) : null;
  if (id && !target) return false;
  if (target) target.scrollIntoView({ behavior, block: "start" });
  else window.scrollTo({ top: 0, behavior });
  return true;
}

export function SectionLink({
  to,
  className,
  current,
  children,
}: {
  to: string;
  className?: string;
  current?: boolean;
  children: ReactNode;
}) {
  function go(e: MouseEvent) {
    if (scrollToSection(to)) e.preventDefault();
  }
  return (
    <a
      href={to ? `/#${to}` : "/"}
      className={className}
      aria-current={current ? "true" : undefined}
      onClick={go}
    >
      {children}
    </a>
  );
}

function useActiveSection() {
  const [active, setActive] = useState("");
  useEffect(() => {
    const seen = new Map<string, boolean>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) seen.set(entry.target.id, entry.isIntersecting);
        setActive(sections.find(({ id }) => seen.get(id))?.id ?? "");
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    for (const { id } of sections) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    const hash = location.hash.slice(1);
    if (hash) requestAnimationFrame(() => scrollToSection(hash));
    return () => observer.disconnect();
  }, []);
  return active;
}

export function SiteLayout({ children }: { children: ReactNode }) {
  const active = useActiveSection();
  return (
    <div className="product landing">
      <header className="landing-header">
        <SectionLink to="">
          <Logo />
        </SectionLink>
        <nav aria-label="Seções">
          {sections.map(({ id, label }) => (
            <SectionLink key={id} to={id} current={active === id}>
              {label}
            </SectionLink>
          ))}
        </nav>
        <div className="landing-header-actions">
          <Button asChild variant="ghost">
            <Link to="/entrar">Entrar</Link>
          </Button>
          <Button asChild>
            <Link to="/cadastro">Começar grátis</Link>
          </Button>
        </div>
      </header>
      <main>{children}</main>
      <footer className="landing-footer">
        <Logo />
        <span>O trabalho criativo, bem cuidado.</span>
        <nav aria-label="Rodapé">
          <SectionLink to="precos">Preços</SectionLink>
          <Link to="/entrar">Entrar</Link>
        </nav>
      </footer>
    </div>
  );
}
