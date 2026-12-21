"use client";

/**
 * The sentence above it, acted out: a request goes from the React screen to the Go service
 * on a Linux box, and the answer comes back. Whoever has the request works fastest; tap
 * anyone to jump to their part. The tour starts it from the beginning ("crew:cheer").
 */
import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

type Job = "type" | "run" | "gear";

const STATIONS = [
  { job: "type", title: "Screen", tools: "React · JavaScript", colour: "#61dafb", shirt: "#3b82c4", skin: "#e0a985", hair: "#5a3420" },
  { job: "run", title: "Service", tools: "Go · Node.js · Python", colour: "#00add8", shirt: "#00add8", skin: "#c68a5e", hair: "#1d1418" },
  { job: "gear", title: "Server", tools: "Linux · Bash · C", colour: "#ffb000", shirt: "#e8930c", skin: "#9c6644", hair: "#141014" },
] as const;

const STEPS = [
  { at: 0, say: "You tap a button on the React screen." },
  { at: 1, say: "The service (Go, Node.js or Python) does the work." },
  { at: 2, say: "All of it runs on a Linux box that I look after." },
  { at: 0, say: "The answer comes back to your screen." },
];

type Point = [number, number];
const TAU = Math.PI * 2;

/** A two-part limb from `a` with its end at `b`. */
function limb(a: Point, b: Point, length: number, bend: 1 | -1) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.max(0.1, Math.min(length * 2 - 0.1, Math.hypot(dx, dy)));
  const angle = Math.atan2(dy, dx) + bend * Math.acos(d / (2 * length));
  return `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${(a[0] + Math.cos(angle) * length).toFixed(1)} ${(a[1] + Math.sin(angle) * length).toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
}

/** Where the body, hands, feet and props are, `t` seconds into a job. Feet rest on y = 100. */
function pose(job: Job, t: number) {
  let hip: Point = [40, 71];
  let lean = 0.08 + Math.sin(t * 2.4) * 0.03;
  let hands: [Point, Point] = [[52, 62], [34, 66]];
  let feet: [Point, Point] = [[48, 98], [34, 98]];
  const props: Record<string, string> = {};

  if (job === "run") {
    const p = t * 9;
    hip = [46, 68 - Math.abs(Math.sin(p)) * 3];
    lean = 0.32;
    feet = [0, Math.PI].map((o) => [46 + Math.sin(p + o) * 17, 98 - Math.max(0, Math.cos(p + o)) * 13]) as [Point, Point];
    hands = [0, Math.PI].map((o) => [54 - Math.sin(p + o) * 14, 55 - Math.max(0, -Math.sin(p + o)) * 7]) as [Point, Point];
    for (let i = 0; i < 3; i++) props[`p${i}`] = `translate(${24 - ((t * 60 + i * 13) % 26)} ${48 + i * 14})`;
  } else if (job === "type") {
    hip = [34, 78];
    lean = 0.16;
    feet = [[52, 98], [46, 98]];
    hands = [[61 + Math.sin(t * 23) * 2, 66 + Math.abs(Math.sin(t * 17)) * 3], [57 - Math.sin(t * 19) * 2, 66 + Math.abs(Math.cos(t * 21)) * 3]];
    for (let i = 0; i < 3; i++) props[`p${i}`] = `translate(73 ${43 + i * 6}) scale(${((t * 0.9 + i * 0.37) % 1) * 0.9 + 0.1} 1)`;
  } else {
    const a = t * 2.2;
    hands = [[62 + Math.cos(a) * 8, 62 + Math.sin(a) * 8], [62 + Math.cos(a + Math.PI) * 8, 62 + Math.sin(a + Math.PI) * 8]];
    lean = 0.2 + Math.cos(a) * 0.08;
    props.p0 = `translate(72 62) rotate(${(a * 180) / Math.PI})`;
    props.p1 = `translate(87 38) rotate(${(-a * 270) / Math.PI})`;
  }
  return { hip, lean, hands, feet, props };
}

const gearPath = (r: number, teeth: number) =>
  Array.from({ length: teeth * 4 }, (_, i) => {
    const a = (i / (teeth * 4)) * TAU;
    const d = i % 4 < 2 ? r : r * 0.78;
    return `${i ? "L" : "M"}${(Math.cos(a) * d).toFixed(1)} ${(Math.sin(a) * d).toFixed(1)}`;
  }).join("") + "Z";

/** The things each person works with. Parts named p0… are moved by the pose. */
function Props({ job, colour }: { job: Job; colour: string }) {
  const line = { stroke: "var(--muted)", strokeWidth: 2.2, fill: "none", strokeLinecap: "round" as const };
  if (job === "run") return <>{[0, 1, 2].map((i) => <path key={i} data-p={`p${i}`} d="M0 0h-9" {...line} stroke={colour} />)}</>;
  if (job === "type")
    return (
      <>
        <path d="M22 80h24M24 80v19M42 80v19M22 80l-4-30M55 70h40M90 70v29" {...line} />
        <rect x="68" y="36" width="28" height="26" rx="2" fill="#0d1110" stroke={colour} strokeWidth="1.600" />
        <path d="M82 62l-3 8M58 68h18" {...line} />
        {[0, 1, 2].map((i) => <rect key={i} data-p={`p${i}`} y="-1" width="20" height="2.500" fill={colour} />)}
      </>
    );
  return (
    <>
      <path d="M72 62v37M64 99h16" {...line} />
      <g data-p="p0">
        <path d={gearPath(15, 9)} fill={colour} />
        <circle r="4" fill="var(--bg)" />
      </g>
      <g data-p="p1">
        <path d={gearPath(9, 7)} fill="var(--muted)" />
        <circle r="2.500" fill="var(--bg)" />
      </g>
    </>
  );
}

function Person({ w }: { w: (typeof STATIONS)[number] }) {
  const stroke = { fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 100 108" className="h-auto w-full overflow-visible" aria-hidden="true">
      <ellipse cx="46" cy="101" rx="34" ry="4" fill={w.colour} opacity="0.16" />
      <g data-p="body">
        <path data-p="leg1" stroke="#2f3f66" strokeWidth="7" {...stroke} />
        <path data-p="arm1" stroke={w.skin} strokeWidth="4.500" opacity="0.75" {...stroke} />
        <path data-p="leg0" stroke="#44598a" strokeWidth="7" {...stroke} />
        <path data-p="torso" stroke={w.shirt} strokeWidth="13" {...stroke} />
        <g data-p="head">
          <circle r="8.500" fill={w.skin} />
          <path d="M-9 1q-2-12 10-11q9 1 8 8q-6-1-9-4q-2 6-9 7z" fill={w.hair} stroke="var(--muted)" strokeWidth="0.700" />
          <circle cx="4" cy="0" r="1.200" fill="#1d1418" />
          <path d="M2 4q2.500 2 5 0" stroke="#7a2f3f" strokeWidth="1" fill="none" strokeLinecap="round" />
        </g>
        <path data-p="shoe0" d="M-3 2q0-5 4-5q6 1 7 5z" fill="#eef0ea" />
        <path data-p="shoe1" d="M-3 2q0-5 4-5q6 1 7 5z" fill="#c3c6bd" />
        <Props job={w.job} colour={w.colour} />
        <path data-p="arm0" stroke={w.skin} strokeWidth="4.500" {...stroke} />
        <path data-p="sleeve" stroke={w.shirt} strokeWidth="7" {...stroke} />
      </g>
    </svg>
  );
}

export function Crew() {
  const still = !!useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [byHand, setByHand] = useState(0); // counts taps, to stay on the chosen one a while
  const active = useRef(0);
  const now = STEPS[step];
  active.current = now.at;

  useEffect(() => {
    if (still) return;
    const next = setTimeout(() => setStep((n) => (n + 1) % STEPS.length), byHand ? 5000 : 2600);
    return () => clearTimeout(next);
  }, [step, byHand, still]);

  useEffect(() => {
    const area = root.current!;
    const people = Array.from(area.querySelectorAll<HTMLElement>("[data-job]")).map((el, i) => ({
      job: el.dataset.job as Job,
      part: Object.fromEntries(Array.from(el.querySelectorAll("[data-p]")).map((p) => [p.getAttribute("data-p")!, p])),
      clock: 0.4 + i,
    }));
    let frame = 0;
    let last = performance.now();

    const draw = (dt: number) => {
      people.forEach((person, i) => {
        // whoever has the request is busy, the others take it easy
        person.clock += dt * (active.current === i ? 1.1 : 0.15);
        const { hip, lean, hands, feet, props } = pose(person.job, person.clock);
        const set = (name: string, attr: string, value: string) => person.part[name]?.setAttribute(attr, value);
        const shoulder: Point = [hip[0] + Math.sin(lean) * 21, hip[1] - Math.cos(lean) * 21];
        set("torso", "d", `M${hip[0]} ${hip[1]}L${shoulder[0]} ${shoulder[1]}`);
        set("head", "transform", `translate(${shoulder[0] + Math.sin(lean) * 12 + 1} ${shoulder[1] - Math.cos(lean) * 12})`);
        [0, 1].forEach((side) => {
          set(`leg${side}`, "d", limb(hip, feet[side], 15, -1));
          set(`shoe${side}`, "transform", `translate(${feet[side][0]} ${feet[side][1]})`);
          const arm = limb([shoulder[0], shoulder[1] + 2], hands[side], 13, 1);
          set(`arm${side}`, "d", arm);
          if (side === 0) set("sleeve", "d", arm.split("L").slice(0, 2).join("L"));
        });
        Object.entries(props).forEach(([name, value]) => set(name, "transform", value));
      });
    };

    const tick = (time: number) => {
      draw(Math.min(0.05, (time - last) / 1000));
      last = time;
      frame = requestAnimationFrame(tick);
    };
    draw(0);

    // they only work while someone can see them
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting && !still) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    });
    seen.observe(area);
    const restart = () => setStep(0);
    window.addEventListener("crew:cheer", restart);
    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
      window.removeEventListener("crew:cheer", restart);
    };
  }, [still]);

  /** The wire between two stations, with the request (or the answer) running along it. */
  const wire = (i: number) => {
    const going = step === i + 1;
    const coming = step === 3;
    return (
      <div aria-hidden="true" className="relative mb-12 h-px flex-1 bg-line">
        {!still && (going || coming) && (
          <motion.span
            key={step}
            className="absolute -top-1 h-2 w-2 rounded-full bg-accent shadow-[0_0_10px_var(--accent)]"
            initial={{ left: coming ? "100%" : "0%", opacity: 1 }}
            animate={{ left: coming ? "0%" : "100%", opacity: [1, 1, 0] }}
            transition={{ duration: 0.8, delay: coming && i === 0 ? 0.8 : 0, ease: "linear" }}
          />
        )}
      </div>
    );
  };

  return (
    <div ref={root} data-guide="crew" className="mx-auto max-w-3xl px-4 py-4">
      <div className="flex items-end gap-2 sm:gap-4">
        {STATIONS.map((w, i) => (
          <div key={w.job} className="contents">
            {i > 0 && wire(i - 1)}
            <button
              type="button"
              data-job={w.job}
              aria-pressed={now.at === i}
              onClick={() => {
                setStep(i);
                setByHand((n) => n + 1);
              }}
              className={`w-20 shrink-0 text-center transition-opacity sm:w-24 ${now.at === i ? "" : "opacity-50 hover:opacity-100"}`}
            >
              <Person w={w} />
              <span className="mt-1 block font-mono text-[0.65rem] font-bold uppercase tracking-widest" style={{ color: w.colour }}>
                {w.title}
              </span>
              <span className="block h-7 font-mono text-[0.55rem] uppercase leading-tight tracking-wide text-muted">{w.tools}</span>
            </button>
          </div>
        ))}
      </div>
      <p role="status" className="mt-3 text-center text-xs text-ink sm:text-sm">{now.say}</p>
      <p className="mt-1 text-center font-mono text-[0.55rem] uppercase tracking-widest text-muted">Git keeps every change to all three</p>
    </div>
  );
}
