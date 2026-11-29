import { useContext } from "react";
import { Sun } from "lucide-react";
import { GlobleContext } from "../../context/GlobleContext";
export default function Welcome() {
  const c = useContext(GlobleContext);
  return (
    <section className="nx-welcome">
      <img
        src="/images/productivity.png"
        alt="Floating glass productivity checklist"
      />
      <div>
        <span className="nx-eyebrow">
          <Sun size={12} /> YOUR SPACE TO DO GREAT THINGS
        </span>
        <h2>
          Find your flow, {c?.user?.firstName || c?.user?.name || "team"}.
        </h2>
        <p>
          Clear priorities. Connected people. Meaningful progress.
          <br />
          Your work, with a little more momentum.
        </p>
        <span className="nx-date" style={{ marginTop: 18 }}>
          {new Date().toLocaleDateString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
        </span>
      </div>
    </section>
  );
}
