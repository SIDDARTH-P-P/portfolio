"use client";

/**
 * A round, cheerful cleaner who stands under the header and reaches up with a long mop
 * to clean the name. She walks along below it and leaves the letters shining. She is
 * drawn on top of the page, so the header stays its own size.
 */
import { motion, useReducedMotion } from "framer-motion";

export function MopName({ name }: { name: string }) {
  const still = !!useReducedMotion();
  const sweep = { duration: 7, repeat: Infinity, ease: "easeInOut" as const, times: [0, 0.45, 0.55, 1] };

  // only as wide as the name, so her path is measured against it
  return (
    <div className="relative w-fit max-w-full">
      <p className="relative truncate font-mono text-xs font-semibold uppercase leading-tight tracking-widest text-ink sm:text-sm">
        {name}
        {/* a wet shine that runs along behind the mop */}
        {!still && (
          <motion.span
            aria-hidden="true"
            className="absolute inset-0 whitespace-nowrap bg-clip-text text-transparent"
            style={{ backgroundImage: "linear-gradient(105deg, transparent 40%, var(--accent) 50%, transparent 60%)", backgroundSize: "300% 100%" }}
            animate={{ backgroundPositionX: ["0%", "100%", "100%", "0%"] }}
            transition={sweep}
          >
            {name}
          </motion.span>
        )}
      </p>
      {/* she starts just after the name and works her way into it */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute top-9 sm:top-[42px]"
        style={{ left: "100%" }}
        animate={still ? undefined : { left: ["100%", "14%", "14%", "100%"] }}
        transition={sweep}
      >
        <Girl still={still} />
      </motion.div>
    </div>
  );
}

const SKIN = "#e8ae84";
const PINK = "#ff7eb6";
const PLUM = "#7c4d9e";
const HAIR = "#3a2230";

/** Faces left, towards the name. */
function Girl({ still }: { still: boolean }) {
  const loop = (duration: number) => ({ duration, repeat: Infinity, ease: "easeInOut" as const });
  return (
    <svg viewBox="0 0 64 60" className="h-10 w-auto overflow-visible sm:h-12">
      {/* legs, stepping */}
      {[30, 42].map((x, i) => (
        <motion.g key={x} animate={still ? undefined : { y: i ? [-1.5, 0, -1.5] : [0, -1.5, 0] }} transition={loop(0.7)}>
          <rect x={x} y="46" width="6" height="11" rx="3" fill={SKIN} />
          <path d={`M${x - 3} 60q0-5 5-5h4v5z`} fill={HAIR} />
        </motion.g>
      ))}
      <motion.g animate={still ? undefined : { y: [0, -1, 0] }} transition={loop(0.7)}>
        {/* round body: dress and apron */}
        <path d="M27 24q10-6 19 0q9 12 6 24q-15 7-31 0q-3-12 6-24z" fill={PINK} />
        <path d="M27 32q7-3 12 0l2 15q-9 3-18 0z" fill="#fff4f8" />
        <circle cx="31" cy="42" r="2" fill={PINK} />
        {/* head: hair, bun and face */}
        <circle cx="37" cy="14" r="12" fill={HAIR} />
        <circle cx="47" cy="7" r="6" fill={HAIR} />
        <circle cx="44" cy="10" r="2.5" fill={PLUM} />
        <circle cx="34" cy="16" r="9.500" fill={SKIN} />
        <path d="M24.500 13q9-12 20-3q-8 1-12-3q-2 5-8 6z" fill={HAIR} />
        <path d="M28 16q1.500-2 3 0M36 16q1.500-2 3 0" stroke={HAIR} strokeWidth="1.300" fill="none" strokeLinecap="round" />
        <path d="M30 20q3 3 6 0" stroke={HAIR} strokeWidth="1.300" fill="none" strokeLinecap="round" />
        <circle cx="27" cy="19" r="2" fill={PINK} opacity="0.6" />
        <circle cx="40" cy="19" r="2" fill={PINK} opacity="0.6" />
      </motion.g>
      {/* reaching up: the long mop scrubs side to side across the letters */}
      <motion.g
        animate={still ? undefined : { rotate: [-5, 5, -5] }}
        transition={loop(0.8)}
        style={{ originX: 0.8, originY: 1 }}
      >
        <path d="M27 34L13-38" stroke="#c9a36a" strokeWidth="2.500" strokeLinecap="round" />
        <path d="M43 30q-6 8-18 2" stroke={SKIN} strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d="M31 28q-8-1-10-14" stroke={SKIN} strokeWidth="5" fill="none" strokeLinecap="round" />
        <circle cx="21.500" cy="12" r="3" fill={SKIN} />
        <circle cx="26" cy="32" r="3" fill={SKIN} />
        <rect x="4" y="-42" width="19" height="5" rx="2" fill={PLUM} />
        <path d="M6-42v-7M10-42v-8M14-42v-8M18-42v-7M21-42v-6" stroke={PLUM} strokeWidth="2.200" strokeLinecap="round" />
      </motion.g>
      {/* soap bubbles drifting off the mop */}
      {!still &&
        [0, 1, 2].map((i) => (
          <motion.circle
            key={i}
            cx={4 + i * 8}
            cy="-44"
            r={1.5 + (i % 2)}
            fill="none"
            stroke="var(--muted)"
            animate={{ cy: [-44, -28], opacity: [0, 1, 0] }}
            transition={{ duration: 1.4, delay: i * 0.45, repeat: Infinity }}
          />
        ))}
      <ellipse cx="38" cy="61" rx="17" ry="2.500" fill="#000" opacity="0.25" />
    </svg>
  );
}
