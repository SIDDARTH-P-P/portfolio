"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useInView } from "framer-motion";
import { Reveal } from "./Reveal";
import { PROJECTS, SKILLS } from "@/lib/data";

function useCount(target: number) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!inView) return;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min((now - start) / 1400, 1);
      setValue(Math.round((1 - Math.pow(1 - progress, 3)) * target));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, target]);

  return { ref, value };
}

function Card({ label, children }: { label: string; children: ReactNode }) {
  return (
    <motion.div whileHover={{ y: -5 }} className="flex h-full flex-col items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-accent">
      {children}
      <p className="eyebrow text-center">{label}</p>
    </motion.div>
  );
}

/** A dial with one piece for each thing counted; they light as the number climbs. */
function Dial({ target, label }: { target: number; label: string }) {
  const { ref, value } = useCount(target);
  const R = 52;
  const round = 2 * Math.PI * R;
  const piece = round / target;
  return (
    <Card label={label}>
      <div ref={ref} className="relative h-32 w-32">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true">
          {Array.from({ length: target }, (_, i) => (
            <circle
              key={i}
              cx="60"
              cy="60"
              r={R}
              fill="none"
              stroke={i < value ? "var(--accent)" : "var(--line)"}
              strokeWidth="8"
              strokeDasharray={`${piece - 5} ${round - piece + 5}`}
              strokeDashoffset={-i * piece}
              className="transition-[stroke] duration-300"
            />
          ))}
        </svg>
        <span className="absolute inset-0 flex items-center justify-center font-display text-6xl">{value}</span>
      </div>
    </Card>
  );
}

/** A little terminal that keeps opening tabs. */
function Tabs() {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref);
  const [count, setCount] = useState(1);

  useEffect(() => {
    if (!seen) return;
    const timer = setInterval(() => setCount((n) => (n % 6) + 1), 900);
    return () => clearInterval(timer);
  }, [seen]);

  return (
    <Card label="Terminal tabs currently open">
      <div ref={ref} className="h-32 w-full max-w-[220px] overflow-hidden rounded-xl border border-line bg-bg" aria-hidden="true">
        <div className="flex gap-1 border-b border-line p-1.5">
          {Array.from({ length: count }, (_, i) => (
            <motion.span
              key={i}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              className={`h-2.5 flex-1 origin-left rounded-sm ${i === count - 1 ? "bg-accent" : "bg-line"}`}
            />
          ))}
        </div>
        <p className="flex h-[calc(100%-1.5rem)] items-center justify-center font-display text-6xl leading-none text-accent">
          ∞<span className="gear-dot ml-2 inline-block h-6 w-2.5 bg-accent" />
        </p>
      </div>
    </Card>
  );
}

export function Stats() {
  return (
    <section data-guide="count" className="py-10 md:py-14 px-4 sm:px-6 md:px-8 border-b border-line">
      <div className="mx-auto max-w-content grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-6 md:pr-4 lg:pr-8">
        <Reveal>
          <Dial target={PROJECTS.length} label="Featured projects" />
        </Reveal>
        {/* REST APIs is a way of working, not a tool */}
        <Reveal delay={0.1}>
          <Dial target={SKILLS.length - 1} label="Core tools & languages" />
        </Reveal>
        <Reveal delay={0.2} className="col-span-2 md:col-span-1">
          <Tabs />
        </Reveal>
      </div>
    </section>
  );
}
