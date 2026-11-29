import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import Brand from "./Brand";
export default function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <main className="nx-auth">
      <section className="nx-auth-art">
        <Link to="/">
          <Brand />
        </Link>
        <img
          src="/images/productivity.png"
          alt="Violet glass productivity objects"
        />
        <h2>
          Your Work.
          <br />
          Your Flow.
          <br />
          <span style={{ color: "var(--nx-accent)" }}>Your Momentum.</span>
        </h2>
        <p>
          A calmer space for ambitious ideas. Bring your people, projects, and
          possibilities together.
        </p>
        <small>
          © {new Date().getFullYear()} NEXORA. Built for what comes next.
        </small>
      </section>
      <section className="nx-auth-form">
        <div>
          {children}
          <div className="nx-auth-demo">
            <span>Just looking around?</span>
            <Link to="/" className="nx-text-button">
              Explore the interactive demo <ArrowUpRight size={13} />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
