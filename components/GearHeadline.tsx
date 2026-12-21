"use client";

/**
 * "Full — Stack Engineer." with a machine running inside the letters.
 * Drag the big gear (or swipe it) and everything turns with it, letters included; a light
 * follows the pointer across the words; click them to throw sparks and rev the machine.
 */
import { motion, type MotionValue } from "framer-motion";
import { useEffect, useRef } from "react";

/** A gear outline round 0,0. */
export function gear(r: number) {
  const teeth = Math.max(7, Math.round(r / 3.2));
  const step = (Math.PI * 2) / teeth;
  let d = "";
  for (let i = 0; i < teeth; i++) {
    [
      [0, r * 0.8], [0.18, r], [0.46, r], [0.64, r * 0.8],
    ].forEach(([at, radius], j) => {
      const a = (i + at) * step;
      d += `${i || j ? "L" : "M"}${(Math.cos(a) * radius).toFixed(2)} ${(Math.sin(a) * radius).toFixed(2)}`;
    });
  }
  return `${d}Z`;
}

/** A wheel that turns: bigger ones turn more slowly, neighbours turn opposite ways. */
function Wheel({ x, y, r, back, colour, hole }: { x: number; y: number; r: number; back?: boolean; colour: string; hole: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {/* turned by hand in the loop below; data-spin is its gearing */}
      <g data-spin={((back ? -1 : 1) * 34) / r}>
        <path d={gear(r)} fill={colour} />
        <circle r={r * 0.52} fill={hole} />
        {[0, 60, 120].map((angle) => (
          <rect key={angle} x={-r * 0.6} y={-r * 0.08} width={r * 1.2} height={r * 0.16} fill={colour} transform={`rotate(${angle})`} />
        ))}
        <circle r={r * 0.16} fill={colour} />
      </g>
    </g>
  );
}

// a train of gears across the width: x, y, size
const TRAIN: [number, number, number][] = [
  [20, 62, 34], [68, 24, 27], [112, 60, 30], [158, 22, 26], [200, 58, 31], [246, 20, 27],
  [288, 56, 30], [334, 22, 28], [376, 60, 29], [421, 24, 27], [464, 62, 32], [500, 20, 24],
];

function Line({ id, text, width, dot }: { id: string; text: string; width: number; dot?: boolean }) {
  const box = width + (dot ? 26 : 0);
  return (
    // sized in ems, so it is exactly as big as the type it replaces
    <svg aria-hidden="true" viewBox={`0 0 ${box} 90`} className="block overflow-visible" style={{ width: `${box / 100}em`, height: "0.9em" }}>
      <radialGradient id={`${id}-light`}>
        <stop offset="0" stopColor="var(--accent-2)" />
        <stop offset="0.5" stopColor="var(--accent)" stopOpacity="0.95" />
        <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
      </radialGradient>
      <clipPath id={id}>
        <text x="0" y="88" fontSize="100" textLength={width} lengthAdjust="spacingAndGlyphs" className="font-display">
          {text}
        </text>
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <rect width={width} height="92" fill="var(--ink)" />
        {/* faint enough that the words still read first */}
        <g opacity="0.55">
          {TRAIN.filter(([x]) => x < width + 20).map(([x, y, r], i) => (
            <Wheel key={x} x={x} y={y} r={r} back={i % 2 === 1} colour={i % 4 === 2 ? "var(--accent-2)" : "var(--accent)"} hole="var(--ink)" />
          ))}
        </g>
        {/* the light that follows the pointer */}
        <circle data-light r="62" fill={`url(#${id}-light)`} opacity="0" />
        {/* light running over the metal */}
        <rect className="gear-shine" x="-120" width="70" height="92" fill="#ffffff" opacity="0.55" transform="skewX(-18)" />
      </g>
      {dot && <rect className="gear-dot" x={width + 6} y="71" width="17" height="17" fill="var(--accent)" />}
    </svg>
  );
}

export function GearHeadline({ lineOneX, lineTwoX }: { lineOneX: MotionValue<string>; lineTwoX: MotionValue<string> }) {
  const root = useRef<HTMLDivElement>(null);
  const machine = useRef<SVGSVGElement>(null);
  // the one drive shaft: every wheel's turn comes from this angle and its own gearing
  const drive = useRef({ angle: 0, speed: 0.9, hover: false, drag: false, from: 0, at: 0 });

  useEffect(() => {
    const d = drive.current;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wheels = Array.from(root.current!.querySelectorAll<SVGGElement>("[data-spin]"));
    let frame = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!d.drag) {
        // a flick carries on, then settles back to its own pace
        const idle = still ? 0 : d.hover ? 3 : 0.9;
        d.speed += (idle - d.speed) * (1 - Math.exp(-dt * 1.3));
        d.angle += d.speed * dt;
      }
      const degrees = (d.angle * 180) / Math.PI;
      wheels.forEach((wheel) => wheel.setAttribute("transform", `rotate(${(degrees * Number(wheel.dataset.spin)) % 360})`));
      frame = requestAnimationFrame(tick);
    };
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    });
    seen.observe(root.current!);
    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
    };
  }, []);

  /** Which way the pointer is from the middle of the big gear. */
  const bearing = (e: React.PointerEvent) => {
    const m = machine.current!.getScreenCTM()!;
    return Math.atan2(e.clientY - (m.d * 130 + m.f), e.clientX - (m.a * 150 + m.e));
  };
  const grab = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    Object.assign(drive.current, { drag: true, speed: 0, from: bearing(e), at: e.timeStamp });
  };
  const turn = (e: React.PointerEvent) => {
    const d = drive.current;
    if (!d.drag) return;
    const to = bearing(e);
    const moved = Math.atan2(Math.sin(to - d.from), Math.cos(to - d.from)) * (84 / 34);
    d.angle += moved;
    d.speed = Math.max(-28, Math.min(28, moved / Math.max(0.008, (e.timeStamp - d.at) / 1000)));
    Object.assign(d, { from: to, at: e.timeStamp });
  };
  const release = () => (drive.current.drag = false);

  const shine = (e: React.PointerEvent) => {
    drive.current.hover = true;
    root.current!.querySelectorAll<SVGCircleElement>("h1 [data-light]").forEach((light) => {
      const svg = light.ownerSVGElement!;
      const at = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
      light.setAttribute("cx", String(at.x));
      light.setAttribute("cy", String(at.y));
      light.setAttribute("opacity", "1");
    });
  };
  const leave = () => {
    drive.current.hover = false;
    root.current!.querySelectorAll("h1 [data-light]").forEach((light) => light.setAttribute("opacity", "0"));
  };
  const spark = (e: React.PointerEvent) => {
    drive.current.speed += 14;
    shine(e);
    const box = root.current!.getBoundingClientRect();
    for (let i = 0; i < 16; i++) {
      const dot = document.createElement("span");
      dot.style.cssText = `position:absolute;left:${e.clientX - box.left}px;top:${e.clientY - box.top}px;width:6px;height:6px;border-radius:9px;pointer-events:none;background:${i % 3 ? "var(--accent)" : "var(--accent-2)"}`;
      root.current!.appendChild(dot);
      const angle = (i / 16) * Math.PI * 2;
      const far = 40 + Math.random() * 60;
      dot.animate(
        [{ transform: "translate(0,0) scale(1.2)", opacity: 1 }, { transform: `translate(${Math.cos(angle) * far}px, ${Math.sin(angle) * far + 30}px) scale(0)`, opacity: 0 }],
        { duration: 600 + Math.random() * 300, easing: "cubic-bezier(.2,.7,.4,1)" }
      ).onfinish = () => dot.remove();
    }
  };

  return (
    <div ref={root} className="relative">
      <h1
        onPointerMove={shine}
        onPointerLeave={leave}
        onPointerDown={spark}
        className="w-fit max-w-full cursor-pointer select-none font-display text-[8.8vw] uppercase leading-none max-md:w-full max-md:text-[min(calc((100vw-4.5rem)/4.98),4.5rem)]"
      >
        <span className="sr-only">Full — Stack Engineer.</span>
        <motion.span aria-hidden="true" style={{ x: lineOneX }} className="block max-md:!transform-none">
          <Line id="line-one" text="Full — Stack" width={498} />
        </motion.span>
        <motion.span aria-hidden="true" style={{ x: lineTwoX }} className="mt-[0.06em] flex max-md:!transform-none">
          <Line id="line-two" text="Engineer" width={336} dot />
        </motion.span>
      </h1>

      {/* the rest of the machine, in the empty space beside the words: take hold of it */}
      <div className="absolute right-8 top-1/2 hidden h-[125%] -translate-y-1/2 flex-col items-center lg:flex">
        <svg
          ref={machine}
          aria-hidden="true"
          viewBox="0 0 300 260"
          fill="none"
          onPointerDown={grab}
          onPointerMove={turn}
          onPointerUp={release}
          onPointerCancel={release}
          onPointerEnter={() => (drive.current.hover = true)}
          onPointerLeave={() => (drive.current.hover = false)}
          className="min-h-0 flex-1 cursor-grab touch-none opacity-80 transition-[opacity,filter] duration-300 hover:opacity-100 hover:drop-shadow-[0_0_24px_rgba(198,255,61,0.25)] active:cursor-grabbing"
        >
        <g stroke="var(--line)">
          <Wheel x={150} y={130} r={84} colour="var(--line)" hole="var(--bg)" />
        </g>
        <Wheel x={150} y={130} r={30} back colour="var(--accent)" hole="var(--bg)" />
        <Wheel x={244} y={60} r={46} back colour="var(--line)" hole="var(--bg)" />
        <Wheel x={244} y={60} r={14} colour="var(--accent-2)" hole="var(--bg)" />
        <Wheel x={64} y={206} r={40} back colour="var(--line)" hole="var(--bg)" />
        <Wheel x={238} y={198} r={34} colour="var(--muted)" hole="var(--bg)" />
        <Wheel x={66} y={52} r={24} colour="var(--muted)" hole="var(--bg)" />
        </svg>
        <p aria-hidden="true" className="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-muted">
          <span className="text-accent">↻</span> drag the gear to spin
        </p>
      </div>
    </div>
  );
}
