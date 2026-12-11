import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Button, Logo } from "@/ui";
import "@/landing.css";

export function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="product landing">
      <header className="landing-header">
        <Link to="/" aria-label="PJ Suite">
          <Logo />
        </Link>
        <nav aria-label="Seções">
          <Link to="/" hash="fluxo">
            Como funciona
          </Link>
          <Link to="/" hash="recursos">
            Recursos
          </Link>
          <Link to="/precos" activeProps={{ "aria-current": "page" }}>
            Preços
          </Link>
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
          <Link to="/precos">Preços</Link>
          <Link to="/entrar">Entrar</Link>
        </nav>
      </footer>
    </div>
  );
}
