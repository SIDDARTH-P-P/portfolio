"use client";

import { useInView, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Reveal } from "./Reveal";
import { ToolIcon } from "./ToolIcons";

// radius is a percentage of the orbit box; speed is degrees a second
const RINGS = [
  { name: "Screen", radius: 43, speed: 7, tools: ["React", "JavaScript"] },
  { name: "Service", radius: 31, speed: -10, tools: ["Go", "Node.js", "Python", "REST APIs"] },
  { name: "System", radius: 18.5, speed: 14, tools: ["Linux", "Bash", "C", "Git"] },
];

const ORBITERS = RINGS.flatMap((ring, r) =>
  ring.tools.map((name, i) => ({ name, ring, start: (i * 360) / ring.tools.length + r * 35 }))
);

const USES: Record<string, string> = {
  React: "screens", JavaScript: "the browser", Go: "services", "Node.js": "services", Python: "scripts & APIs",
  "REST APIs": "talking", Linux: "servers", Bash: "automation", C: "close to metal", Git: "history",
};

/** Where an orbiting tool sits after `turned` seconds. */
function place(o: (typeof ORBITERS)[number], turned: number) {
  const a = ((o.start + o.ring.speed * turned) * Math.PI) / 180;
  return {
    left: `${(50 + Math.cos(a) * o.ring.radius).toFixed(2)}%`,
    top: `${(50 + Math.sin(a) * o.ring.radius).toFixed(2)}%`,
  };
}

export function TechStack() {
  const [active, setActive] = useState("Go");
  const box = useRef<HTMLDivElement>(null);
  const planets = useRef<(HTMLButtonElement | null)[]>([]);
  const turned = useRef(0);
  const hovering = useRef(false);
  const holdUntil = useRef(0);
  const seen = useInView(box, { amount: 0.2 });
  const still = useReducedMotion();

  // turn the rings; they wait while the pointer is over them
  useEffect(() => {
    if (!seen || still) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      if (!hovering.current) turned.current += Math.min(now - last, 50) / 1000;
      last = now;
      ORBITERS.forEach((o, i) => {
        const el = planets.current[i];
        if (el) Object.assign(el.style, place(o, turned.current));
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [seen, still]);

  // name one tool after another until someone picks
  useEffect(() => {
    if (!seen || still) return;
    const timer = setInterval(() => {
      if (hovering.current || Date.now() < holdUntil.current) return;
      setActive((name) => ORBITERS[(ORBITERS.findIndex((o) => o.name === name) + 1) % ORBITERS.length].name);
    }, 2200);
    return () => clearInterval(timer);
  }, [seen, still]);

  const pick = (name: string) => {
    holdUntil.current = Date.now() + 6000;
    setActive(name);
  };

  return (
    <section data-guide="juggle" id="stack" className="py-10 md:py-14 px-4 sm:px-6 md:px-8 border-b border-line">
      <div className="mx-auto max-w-content">
        <Reveal>
          <p className="eyebrow mb-4">04 / Technical stack</p>
        </Reveal>

        <div className="grid md:grid-cols-2 gap-8 md:gap-12 items-center md:pr-4 lg:pr-8">
          <Reveal delay={0.05}>
            <h2 className="font-display text-3xl sm:text-4xl md:text-5xl uppercase leading-[1.08] mb-6">
              Tools I keep <span className="about-shine">in orbit.</span>
            </h2>
            <div className="space-y-4">
              {RINGS.map((ring) => (
                <div key={ring.name}>
                  <p className="eyebrow mb-2">{ring.name}</p>
                  <div className="flex flex-wrap gap-2">
                    {ring.tools.map((name) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => pick(name)}
                        onPointerEnter={() => pick(name)}
                        onFocus={() => pick(name)}
                        aria-pressed={name === active}
                        className={`flex items-center gap-2 rounded-full border px-3.5 py-2 font-mono text-xs transition-all ${
                          name === active ? "border-accent bg-accent/10 text-ink -translate-y-0.5" : "border-line bg-surface text-muted"
                        }`}
                      >
                        <ToolIcon name={name} className="h-4 w-4" />
                        {name}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Reveal>

          <Reveal delay={0.15}>
            <div
              ref={box}
              onPointerEnter={(e) => e.pointerType === "mouse" && (hovering.current = true)}
              onPointerLeave={() => (hovering.current = false)}
              className="relative mx-auto aspect-square w-full max-w-[440px]"
            >
              <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden="true">
                {RINGS.map((ring) => {
                  const on = ring.tools.includes(active);
                  return (
                    <circle
                      key={ring.name}
                      cx="50"
                      cy="50"
                      r={ring.radius}
                      fill="none"
                      stroke={on ? "var(--accent)" : "var(--muted)"}
                      strokeOpacity={on ? 0.8 : 0.3}
                      strokeWidth="0.3"
                      strokeDasharray="1.2 1.6"
                    />
                  );
                })}
              </svg>

              <div className="absolute left-1/2 top-1/2 flex h-[23%] w-[23%] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border border-accent bg-surface text-center shadow-[0_0_40px_-8px_var(--accent)]">
                <span key={active} className="orbit-pop flex flex-col items-center">
                  <ToolIcon name={active} className="h-6 w-6 sm:h-8 sm:w-8" />
                  <span className="mt-1 font-mono text-[9px] sm:text-[11px] leading-tight text-ink">{USES[active]}</span>
                </span>
              </div>

              {ORBITERS.map((o, i) => (
                <button
                  key={o.name}
                  ref={(el) => {
                    planets.current[i] = el;
                  }}
                  type="button"
                  tabIndex={-1}
                  aria-label={o.name}
                  title={o.name}
                  onClick={() => pick(o.name)}
                  onPointerEnter={() => pick(o.name)}
                  style={place(o, turned.current)}
                  className={`absolute flex h-10 w-10 sm:h-12 sm:w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border bg-surface transition-[scale,border-color] duration-300 ${
                    o.name === active ? "border-accent scale-125 z-10" : "border-line"
                  }`}
                >
                  <ToolIcon name={o.name} className="h-5 w-5 sm:h-6 sm:w-6" />
                </button>
              ))}
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
