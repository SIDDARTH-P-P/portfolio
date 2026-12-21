"use client";

/**
 * The tech ticker as a row of crates on wheels. It has no man of its own: the guide
 * (RopeMan) walks over and pushes it out of view, then a new load rolls in.
 * He asks for that with the events "strip:reload" and "strip:home".
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

export function PushStrip({ items }: { items: string[] }) {
  const band = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLUListElement>(null);
  const [k, setK] = useState(1); // same pixels-per-unit as the man
  const [per, setPer] = useState(items.length); // crates in one load
  const [trip, setTrip] = useState(0);
  const load = Array.from({ length: Math.min(per, items.length) }, (_, i) => items[(trip * per + i) % items.length]);

  // where the row stands: to the right, leaving him room behind it
  const home = useCallback(() => Math.max(8, band.current!.clientWidth - row.current!.offsetWidth - 150 * k), [k]);

  const roll = useCallback((to: number, seconds: number) => {
    const el = row.current!;
    el.style.transition = seconds ? `transform ${seconds}s cubic-bezier(0.16, 1, 0.3, 1)` : "none";
    el.style.transform = `translateX(${to}px)`;
    const turns = (to / (6 * k * 2 * Math.PI)) * 360;
    el.querySelectorAll<HTMLElement>("[data-wheel]").forEach((w) => {
      w.style.transition = el.style.transition;
      w.style.transform = `rotate(${turns}deg)`;
    });
  }, [k]);

  useEffect(() => {
    const fit = () => {
      const w = window.innerWidth;
      setK(w < 640 ? 0.75 : 1);
      setPer(w < 640 ? 3 : w < 1100 ? 5 : items.length);
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [items.length]);

  useEffect(() => {
    roll(home(), 0);
    const back = () => roll(home(), 0.7);
    const reload = () => {
      flushSync(() => setTrip((n) => n + 1));
      roll(band.current!.clientWidth, 0);
      void row.current!.offsetWidth; // so the next move starts from off screen
      roll(home(), 1.8);
    };
    window.addEventListener("strip:home", back);
    window.addEventListener("strip:reload", reload);
    return () => {
      window.removeEventListener("strip:home", back);
      window.removeEventListener("strip:reload", reload);
    };
  }, [home, roll, per]);

  return (
    <div ref={band} data-guide="push" className="relative overflow-hidden" style={{ height: 130 * k }}>
      <ul ref={row} id="push-row" className="absolute bottom-0 left-0 flex w-max items-end will-change-transform" style={{ gap: 6 * k }}>
        {load.map((name) => (
          <li key={name} className="relative" style={{ paddingBottom: 11 * k }}>
            <span
              className="flex items-center justify-center gap-2 rounded-md border-2 border-line bg-surface px-2.5 font-mono text-[0.65rem] uppercase tracking-widest text-ink sm:px-5 sm:text-sm"
              style={{ height: 82 * k }}
            >
              <span className="text-accent">◆</span>
              {name}
            </span>
            {["left-2", "right-2"].map((side) => (
              <span
                key={side}
                data-wheel
                className={`absolute bottom-0 ${side} rounded-full border-2 border-muted bg-bg`}
                style={{ width: 12 * k, height: 12 * k }}
              >
                <span className="absolute left-1/2 top-0 h-1/2 w-px bg-muted" />
              </span>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}
