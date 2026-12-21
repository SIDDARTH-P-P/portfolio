"use client";

/**
 * The rope. It swings from its top like a real one, and shivers when he grabs it,
 * lets go or climbs. The stretch between the top and his hands vibrates like a string,
 * so it is still exactly where he holds it. `sway` tells him how far he swings with it.
 */
import { useEffect, useRef } from "react";
import type { MotionValue } from "framer-motion";

type Props = {
  length: MotionValue<number>;
  manX: MotionValue<number>;
  manY: MotionValue<number>;
  sway: MotionValue<number>;
  still: boolean;
};

export function Rope({ length, manX, manY, sway, still }: Props) {
  const svg = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const paths = Array.from(svg.current!.querySelectorAll("path"));
    const knot = svg.current!.querySelector("circle")!;
    let frame = 0;
    let last = performance.now();
    let energy = 0;
    let held = false;
    let lastY = manY.get();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000) || 0.016;
      last = now;
      const k = window.innerWidth < 640 ? 0.75 : 1;
      const top = window.innerWidth - (window.innerWidth < 768 ? 18 : 32);
      const long = Math.max(1, length.get());
      const y = manY.get();
      const holding = Math.abs(manX.get() + 100 * k - top) < 6 && y + 70 * k < long;

      // grabbing or letting go jolts it; climbing keeps it moving; then it settles
      if (holding !== held) energy = 1;
      held = holding;
      if (holding) energy = Math.max(energy, Math.min(0.8, Math.abs(y - lastY) / dt / 350));
      lastY = y;
      energy *= Math.exp(-dt * 1.6);

      const t = now / 1000;
      const swing = still ? 0 : (1.5 + 7 * energy) * Math.sin(t * 3.1);
      const shiver = still ? 0 : 6 * energy;
      const hands = holding ? Math.max(20, y + 75 * k) : long;
      const below = holding ? Math.min(long, y + 165 * k) : long; // under his feet the end is free
      const at = (d: number) => {
        let off = swing * (d / long);
        if (d < hands) off += shiver * Math.sin((Math.PI * d) / hands) * Math.sin(t * 27 - d * 0.015);
        if (d > below) off += shiver * 1.4 * ((d - below) / (long - below || 1)) * Math.sin(t * 19 - d * 0.09);
        return top + off;
      };

      let path = `M${at(0)} 0`;
      for (let i = 1; i <= 36; i++) path += `L${at((long * i) / 36).toFixed(1)} ${((long * i) / 36).toFixed(1)}`;
      paths.forEach((p) => p.setAttribute("d", path));
      knot.setAttribute("cx", String(at(long)));
      knot.setAttribute("cy", String(long));
      sway.set(holding ? swing * (hands / long) : 0);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [length, manX, manY, sway, still]);

  return (
    <svg ref={svg} aria-hidden="true" className="pointer-events-none fixed inset-0 z-30 h-full w-full" fill="none">
      {/* twisted strands: a dark core with lighter turns round it */}
      <path stroke="#8d6c40" strokeWidth="4" strokeLinecap="round" />
      <path stroke="#c9a36a" strokeWidth="4" strokeDasharray="2.5 3" />
      <circle r="4" fill="#8d6c40" />
    </svg>
  );
}
