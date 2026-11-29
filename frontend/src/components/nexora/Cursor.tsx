import { useEffect, useRef } from "react";

/** An optional pointer halo: the native cursor and all native input behavior remain intact. */
export default function Cursor() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const media = matchMedia(
      "(pointer:fine) and (prefers-reduced-motion:no-preference)",
    );
    if (!media.matches) return;
    const move = (e: PointerEvent) => {
      const el = ref.current;
      if (!el) return;
      el.style.opacity = "1";
      el.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
      const target = e.target as Element;
      el.classList.toggle(
        "active",
        !!target.closest("button,a,[draggable=true]"),
      );
      el.classList.toggle(
        "text",
        !!target.closest("input,textarea,[contenteditable=true]"),
      );
      const surface = target.closest<HTMLElement>(".nx-stat,.nx-project");
      if (surface) {
        const rect = surface.getBoundingClientRect();
        surface.style.setProperty("--pointer-x", `${e.clientX - rect.left}px`);
        surface.style.setProperty("--pointer-y", `${e.clientY - rect.top}px`);
      }
    };
    const hide = () => {
      if (ref.current) ref.current.style.opacity = "0";
    };
    const down = () => ref.current?.classList.add("pressed");
    const up = () => ref.current?.classList.remove("pressed");
    window.addEventListener("pointermove", move);
    document.addEventListener("pointerleave", hide);
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", hide);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
    };
  }, []);
  return <div ref={ref} className="nx-cursor" aria-hidden="true" />;
}
