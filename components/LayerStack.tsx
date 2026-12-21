"use client";

import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { gear } from "./GearHeadline";

const LAYERS = [
  { name: "Screen", tools: "React · JavaScript", text: "What you see and tap: pages built with React." },
  { name: "Service", tools: "Go · Node.js · Python", text: "The work behind it: clean, predictable APIs." },
  { name: "System", tools: "Linux · Bash · C", text: "Where it runs: a Linux box I look after from the terminal." },
];

// isometric slab: centre x, half width, half depth, thickness
const CX = 180, W = 130, H = 55, T = 30;
const TOPS = [112, 184, 256];
const LIFT = 48; // how far the layers above the open one move up
const SKEW = (Math.atan(H / W) * 180) / Math.PI;

const WHEELS = [
  { x: 0, y: 4, r: 30, turn: 1 },
  { x: -47, y: 16, r: 19, turn: -1 },
  { x: 44, y: -10, r: 17, turn: -1 },
];

/** The three layers of the stack; the open one lifts the others off and shows its gears. */
export function LayerStack() {
  const [open, setOpen] = useState(0);
  const holdUntil = useRef(0);
  const box = useRef<HTMLDivElement>(null);
  const seen = useInView(box, { amount: 0.3 });
  const still = useReducedMotion();

  useEffect(() => {
    if (!seen || still) return;
    const timer = setInterval(() => {
      if (Date.now() >= holdUntil.current) setOpen((i) => (i + 1) % LAYERS.length);
    }, 3000);
    return () => clearInterval(timer);
  }, [seen, still]);

  const pick = (i: number) => {
    holdUntil.current = Date.now() + 7000;
    setOpen(i);
  };

  return (
    <div ref={box} className="w-full max-w-[380px] mx-auto">
      <svg viewBox="0 0 360 348" className="block w-full h-auto select-none" aria-hidden="true">
        {/* bottom layer first, so the ones above cover it */}
        {[2, 1, 0].map((i) => {
          const y = TOPS[i];
          const on = i === open;
          const face = on ? "var(--accent)" : "var(--surface)";
          const edge = on ? "var(--accent)" : "var(--muted)";
          const top = `${CX},${y - H} ${CX + W},${y} ${CX},${y + H} ${CX - W},${y}`;
          return (
            <motion.g
              key={LAYERS[i].name}
              initial={false}
              animate={{ y: i < open ? -LIFT : 0 }}
              transition={still ? { duration: 0 } : { type: "spring", stiffness: 120, damping: 17 }}
              onClick={() => pick(i)}
              onPointerEnter={(e) => e.pointerType === "mouse" && i <= open && pick(i)}
              className="cursor-pointer"
            >
              <g stroke={edge} strokeOpacity={on ? 1 : 0.45} strokeWidth="1.2" strokeLinejoin="round">
                <polygon points={`${CX - W},${y} ${CX},${y + H} ${CX},${y + H + T} ${CX - W},${y + T}`} fill={face} />
                <polygon points={`${CX},${y + H} ${CX + W},${y} ${CX + W},${y + T} ${CX},${y + H + T}`} fill={face} />
                <polygon points={top} fill={face} />
              </g>
              {/* shade the two sides so it reads as a solid block */}
              <polygon points={`${CX - W},${y} ${CX},${y + H} ${CX},${y + H + T} ${CX - W},${y + T}`} fill="#000" opacity={on ? 0.14 : 0.08} />
              <polygon points={`${CX},${y + H} ${CX + W},${y} ${CX + W},${y + T} ${CX},${y + H + T}`} fill="#000" opacity={on ? 0.3 : 0.18} />

              <g transform={`translate(${CX} ${y}) scale(1 0.46)`} opacity={on ? 0.85 : 0.18}>
                {WHEELS.map((w) => (
                  <g key={w.x} transform={`translate(${w.x} ${w.y})`}>
                    <g className={on ? "stack-spin" : undefined} style={{ animationDuration: `${w.r / 5}s`, animationDirection: w.turn > 0 ? "normal" : "reverse" }}>
                      <path d={gear(w.r)} fill={on ? "var(--bg)" : "var(--muted)"} />
                      <circle r={w.r * 0.45} fill={face} />
                      <rect x={-w.r * 0.55} y={-w.r * 0.09} width={w.r * 1.1} height={w.r * 0.18} fill={on ? "var(--bg)" : "var(--muted)"} />
                    </g>
                  </g>
                ))}
              </g>

              <g fill={on ? "var(--bg)" : "var(--ink)"}>
                <text transform={`translate(${CX - W / 2} ${y + H / 2 + T / 2}) skewY(${SKEW})`} textAnchor="middle" dominantBaseline="central" className="font-display uppercase" fontSize="15" letterSpacing="1">
                  {LAYERS[i].name}
                </text>
                <text transform={`translate(${CX + W / 2} ${y + H / 2 + T / 2}) skewY(${-SKEW})`} textAnchor="middle" dominantBaseline="central" className="font-mono" fontSize="9.5" fontWeight="600">
                  {LAYERS[i].tools}
                </text>
              </g>
            </motion.g>
          );
        })}
      </svg>

      <div className="mt-4 flex justify-center gap-2">
        {LAYERS.map((layer, i) => (
          <button
            key={layer.name}
            type="button"
            onClick={() => pick(i)}
            aria-pressed={i === open}
            className={`rounded-full border px-4 py-1.5 font-mono text-xs transition-colors ${
              i === open ? "border-accent bg-accent text-bg" : "border-line text-muted hover:text-ink hover:border-accent"
            }`}
          >
            {layer.name}
          </button>
        ))}
      </div>

      <div className="mt-3 min-h-[2.75rem] text-center text-sm text-muted">
        <AnimatePresence mode="wait" initial={false}>
          <motion.p key={open} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
            <span className="sr-only">{LAYERS[open].tools}. </span>
            {LAYERS[open].text}
          </motion.p>
        </AnimatePresence>
      </div>
    </div>
  );
}
