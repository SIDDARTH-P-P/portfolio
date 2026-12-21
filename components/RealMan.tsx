"use client";

/**
 * The guide drawn as a jointed person, side on. Poses are joint angles, so knees and
 * elbows bend like real ones, feet stay on the floor, and jumps follow gravity.
 */
import { useEffect, useRef } from "react";

export type Action = "wave" | "layers" | "graduate" | "code" | "juggle" | "count" | "mail";
/** What his body is doing: getting from place to place, or acting out a section. */
export type Doing = Action | "climb" | "fall" | "land" | "walk" | "run" | "push";

/** degrees; forward (the way he faces) is positive */
type Pose = {
  lean: number; head: number;
  s1: number; e1: number; s2: number; e2: number; // near and far arm: shoulder, elbow
  a1: number; k1: number; a2: number; k2: number; // near and far leg: hip, knee
};

const pose = (p: Partial<Pose>): Pose => ({
  lean: 3, head: 0, s1: 6, e1: 14, s2: -5, e2: 12, a1: 5, k1: 6, a2: -5, k2: 5, ...p,
});
const both = (s: number, e: number, a: number, k: number, lean = 3, head = 0) =>
  pose({ s1: s, e1: e, s2: s - 6, e2: e, a1: a, k1: k, a2: a - 5, k2: k, lean, head });

// a small hop off the rope: knees up a little, arms out for balance
const FALL = pose({ lean: 6, head: -2, s1: 42, e1: 30, s2: 26, e2: 34, a1: 28, k1: 44, a2: 6, k2: 30 });
const LAND = both(22, 30, 30, 56, 14, -4);

export type Move = "toss" | "launch" | "send";
export const DURATION: Record<Move, number> = { toss: 2, launch: 2.2, send: 2 };

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (u: number) => u * u * (3 - 2 * u);
const mix = (a: Pose, b: Pose, u: number) => {
  const out = { ...a };
  (Object.keys(a) as (keyof Pose)[]).forEach((key) => (out[key] = a[key] + (b[key] - a[key]) * u));
  return out;
};
/** How he stands while explaining a section. */
function acting(action: Doing, t: number): Pose {
  const breathe = Math.sin(t * 2.2);
  const idle = { lean: 3 + breathe, head: breathe };
  switch (action) {
    case "wave":
      return pose({ ...idle, s1: 140, e1: 35 + Math.sin(t * 9) * 28 });
    case "layers": {
      // talking with his hands
      return pose({ ...idle, head: 4 + breathe * 2, s1: 42 + Math.sin(t * 2.6) * 14, e1: 68 + Math.sin(t * 3.4) * 12, s2: 8, e2: 30 });
    }
    case "graduate":
      return pose({ ...idle, head: -4 + breathe, s1: 62, e1: 48, s2: -8 });
    case "code":
      return pose({ lean: 10 + breathe * 0.6, head: 8, s1: 28 + Math.sin(t * 16) * 3, e1: 68 + Math.sin(t * 21) * 6, s2: 24, e2: 70 - Math.sin(t * 16) * 6, a1: 88, k1: 90, a2: 82, k2: 86 });
    case "juggle":
      return pose({ ...idle, head: -12 + Math.sin(t * 5) * 5, s1: 22 + Math.sin(t * 7) * 10, e1: 78 + Math.sin(t * 7) * 16, s2: 18 - Math.sin(t * 7) * 10, e2: 80 - Math.sin(t * 7) * 16, a1: 12, k1: 12, a2: -10, k2: 8 });
    case "count":
      // counting it off on a raised hand
      return pose({ ...idle, head: -4, s1: 95 + Math.sin(t * 4) * 6, e1: 80, s2: -6 });
    case "mail":
      return pose({ ...idle, s1: 70 + Math.sin(t * 2.5) * 8, e1: 45, s2: -10 });
    case "fall":
      return FALL;
    case "land":
      return LAND;
    case "walk":
      return walking(t);
    case "run":
      return running(t);
    case "push":
      return pushing(t);
    case "climb":
      return climbing(t);
  }
}

/** Longer, quicker strides for crossing the whole screen. */
function running(t: number): Pose {
  const p = t * 13;
  const s = Math.sin(p);
  return pose({
    lean: 14, head: -8,
    s1: -48 * s, e1: 80, s2: 48 * s, e2: 80,
    a1: 40 * s, k1: 14 + 86 * Math.max(0, Math.cos(p)), a2: -40 * s, k2: 14 + 86 * Math.max(0, -Math.cos(p)),
  });
}

/** Leaning into a load: arms out, long slow strides. */
function pushing(t: number): Pose {
  const p = t * 10;
  const s = Math.sin(p);
  return pose({
    lean: 28, head: -16,
    s1: 85 + s * 2, e1: 55, s2: 82 - s * 2, e2: 55,
    a1: -6 + 26 * s, k1: 10 + 44 * Math.max(0, Math.cos(p)), a2: -6 - 26 * s, k2: 10 + 44 * Math.max(0, -Math.cos(p)),
  });
}

// where he is while on the rope, in drawing units
const ROPE_X = 100;
const HANG_X = 80;
const HANG_Y = 126;
const UPPER = 22;
const FORE = 22;
const TRUNK = 33; // hips to shoulders

/** The two joint directions (degrees from straight down) that put the end of a limb on a point. */
function reach(dx: number, dy: number, first: number, second: number, bend: 1 | -1) {
  const d = Math.max(Math.abs(first - second) + 0.1, Math.min(first + second - 0.1, Math.hypot(dx, dy)));
  const aim = Math.atan2(dx, dy);
  const open = (a: number, b: number) => Math.acos((a * a + d * d - b * b) / (2 * a * d));
  const deg = 180 / Math.PI;
  return [(aim - bend * open(first, second)) * deg, (aim + bend * open(second, first)) * deg];
}

/** Hand over hand: each limb is worked out from where the rope is, so it really holds it. */
function climbing(t: number): Pose {
  const c = smooth(Math.sin(t * 7) * 0.5 + 0.5);
  const lean = 6;
  const sx = HANG_X + TRUNK * Math.sin(rad(lean));
  const sy = HANG_Y - TRUNK * Math.cos(rad(lean));
  const arm = (u: number) => {
    const [upper, fore] = reach(ROPE_X - sx, 2 - u * 30, UPPER, FORE, 1);
    return { s: upper + lean, e: fore - upper };
  };
  const leg = (u: number) => {
    const [thigh, shin] = reach(ROPE_X - 5 - HANG_X, 40 - u * 12, THIGH, SHIN, -1);
    return { a: thigh, k: thigh - shin };
  };
  const near = arm(c), far = arm(1 - c), front = leg(1 - c), back = leg(c);
  return pose({ lean, head: -6, s1: near.s, e1: near.e, s2: far.s, e2: far.e, a1: front.a, k1: front.k, a2: back.a, k2: back.k });
}

/** Where a hand ends up for a given pose, so fingers can be drawn round the rope there. */
function handAt(hipX: number, hipY: number, lean: number, shoulder: number, elbow: number) {
  const upper = rad(shoulder - lean);
  const fore = rad(shoulder + elbow - lean);
  return {
    x: hipX + TRUNK * Math.sin(rad(lean)) + UPPER * Math.sin(upper) + FORE * Math.sin(fore),
    y: hipY - TRUNK * Math.cos(rad(lean)) + UPPER * Math.cos(upper) + FORE * Math.cos(fore),
  };
}

/** A closed hand: three fingers across the rope and a thumb. */
const Grip = ({ n, far }: { n: 1 | 2; far?: boolean }) => (
  <g data-j={`grip${n}`} opacity="0" style={far ? { filter: "brightness(0.8)" } : undefined}>
    <g fill={SKIN} stroke="#8a5a38" strokeWidth="0.700">
      <rect x="-4.500" y="-5.500" width="9" height="3.600" rx="1.800" />
      <rect x="-5" y="-1.900" width="10" height="3.600" rx="1.800" />
      <rect x="-4.500" y="1.700" width="9" height="3.600" rx="1.800" />
      <path d="M-6 2q-2-7 4-7l1 2.500q-3 1-2 5z" />
    </g>
  </g>
);

function walking(t: number): Pose {
  const p = t * 10.5;
  const s = Math.sin(p);
  return pose({
    lean: 6, head: -2,
    s1: -24 * s, e1: 18 + 12 * Math.max(0, -s), s2: 24 * s, e2: 18 + 12 * Math.max(0, s),
    a1: 26 * s, k1: 8 + 52 * Math.max(0, Math.cos(p)), a2: -26 * s, k2: 8 + 52 * Math.max(0, -Math.cos(p)),
  });
}

const THIGH = 30;
const SHIN = 30;
const rad = (d: number) => (d * Math.PI) / 180;
/** hips to the lowest foot, so he always stands on the floor whatever the knees do */
const legReach = (p: Pose) =>
  Math.max(THIGH * Math.cos(rad(p.a1)) + SHIN * Math.cos(rad(p.a1 - p.k1)), THIGH * Math.cos(rad(p.a2)) + SHIN * Math.cos(rad(p.a2 - p.k2))) + 5;

const SKIN = "#c08457";
const HAIR = "#17141a";
const JEANS = "#44598a";
const JEANS_FAR = "#2f3f66";
const SHOE = "#eef0ea";

const Leg = ({ n, far }: { n: 1 | 2; far?: boolean }) => (
  <g data-j={`a${n}`}>
    <path d="M-6 0C-7 10-5 22-4.500 30h9C5 22 7 10 6 0Z" fill={far ? JEANS_FAR : JEANS} />
    <g transform="translate(0 30)">
      <g data-j={`k${n}`}>
        <circle r="4.600" fill={far ? JEANS_FAR : JEANS} />
        <path d="M-4.600 0C-5.500 9-3.500 20-3 28h6C3.500 20 4.500 9 4.600 0Z" fill={far ? JEANS_FAR : JEANS} />
        <path d="M-4 26h6q2 3 8 4q3 1 2 5H-4q-1.500-4 0-9z" fill={far ? "#c3c6bd" : SHOE} />
      </g>
    </g>
  </g>
);

const Arm = ({ n, far, children }: { n: 1 | 2; far?: boolean; children?: React.ReactNode }) => (
  <g transform="translate(0 -33)">
    <g data-j={`s${n}`}>
      <path d="M-4.500-2q4.500-4 9 0L3.500 23h-7z" fill="var(--accent)" style={far ? { filter: "brightness(0.7)" } : undefined} />
      <g transform="translate(0 22)">
        <g data-j={`e${n}`}>
          <circle r="3.400" fill={SKIN} />
          <path d="M-3.200 0h6.400L2.300 19h-4.600z" fill={SKIN} />
          <path d="M-2.600 18q-1.500 6 2.600 8q4.500 0 3.500-5l-1-3z" fill={SKIN} />
          {children}
        </g>
      </g>
    </g>
  </g>
);

const label = (x: number, y: number, text: string, size = 8, fill = "var(--ink)") => (
  <text x={x} y={y} textAnchor="middle" fontSize={size} fontWeight="800" fill={fill}>{text}</text>
);

export function RealMan({ doing, move = null, climbing = false, still = false, className = "" }: {
  doing: Doing; move?: Move | null; climbing?: boolean; still?: boolean; className?: string;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const live = useRef({ doing, move, climbing });
  live.current = { doing, move, climbing };

  useEffect(() => {
    const root = svg.current!;
    const names = ["man", "torso", "head", "s1", "e1", "s2", "e2", "a1", "k1", "a2", "k2", "held", "props", "cap", "flycap", "rocket", "plane", "balls", "shadow", "grip1", "grip2"];
    let parts: Record<string, SVGGElement[]> = {};
    const set = (name: string, attr: string, value: string) => parts[name].forEach((el) => el.setAttribute(attr, value));

    let frame = 0;
    let shown = acting(live.current.doing, 0);
    let hipX = live.current.doing === "climb" ? 80 : 100;
    let hipY = 126;
    let last = performance.now();
    let clock = 0;
    let moveStart = 0;
    let lastMove: Move | null = null;
    let lastDoing: Doing | null = null;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { doing, move, climbing } = live.current;
      // props come and go with what he is doing, so look the pieces up again
      if (doing !== lastDoing) {
        lastDoing = doing;
        parts = Object.fromEntries(names.map((n) => [n, Array.from(root.querySelectorAll<SVGGElement>(`[data-j="${n}"]`))]));
      }
      // on the rope he only works his arms and legs while the page is moving
      if (doing !== "climb" || climbing) clock += dt;
      if (move !== lastMove) { lastMove = move; moveStart = now; }
      const since = (now - moveStart) / 1000;

      // every change of pose is eased into, so nothing ever snaps
      const ease = still ? 1 : 1 - Math.exp(-dt * (doing === "land" ? 22 : doing === "climb" ? 24 : 11));
      shown = mix(shown, acting(doing, clock), ease);
      // on the rope his hips hang to one side, so the rope is in his hands, not through him
      hipX += ((doing === "climb" ? HANG_X : 100) - hipX) * ease;
      const offFloor = doing === "climb" || doing === "fall";
      hipY += ((offFloor ? 126 : 190 - legReach(shown)) - hipY) * (still ? 1 : 1 - Math.exp(-dt * 20));

      set("man", "transform", `translate(${hipX} ${hipY})`);
      set("torso", "transform", `rotate(${shown.lean})`);
      set("head", "transform", `translate(0 -38) rotate(${shown.head})`);
      (["s1", "e1", "s2", "e2", "a1", "a2"] as const).forEach((j) => set(j, "transform", `rotate(${-shown[j]})`));
      set("k1", "transform", `rotate(${shown.k1})`);
      set("k2", "transform", `rotate(${shown.k2})`);
      ([["grip1", shown.s1, shown.e1], ["grip2", shown.s2, shown.e2]] as const).forEach(([name, shoulder, elbow]) => {
        const hand = handAt(hipX, hipY, shown.lean, shoulder, elbow);
        set(name, "transform", `translate(${hand.x} ${hand.y})`);
        // closed only once the hand has reached the rope
        set(name, "opacity", doing === "climb" && Math.abs(hand.x - ROPE_X) < 5 ? "1" : "0");
      });
      set("shadow", "transform", `translate(${hipX} 191)`);
      set("shadow", "opacity", offFloor ? "0" : "0.28");

      const tossing = move === "toss" && since < 1.8;
      set("cap", "opacity", tossing ? "0" : "1");
      const u = clamp(since / 1.8);
      set("flycap", "opacity", tossing ? "1" : "0");
      set("flycap", "transform", `translate(${106} ${66 - 4 * 75 * u * (1 - u)}) rotate(${720 * u})`);
      const launch = move === "launch" ? clamp((since - 0.3) / 1.5) : -1;
      set("rocket", "opacity", launch >= 0 && launch < 1 ? "1" : "0");
      set("rocket", "transform", `translate(172 ${160 - 210 * launch * launch})`);
      const sent = move === "send" ? clamp(since / 1.7) : -1;
      set("plane", "opacity", sent >= 0 && sent < 1 ? "1" : "0");
      set("plane", "transform", `translate(${135 + 90 * sent} ${95 - 110 * sent * sent}) rotate(${-25 * sent})`);
      parts.balls.forEach((el, i) => {
        const a = clock * 3.4 + (i * 2 * Math.PI) / 3;
        el.setAttribute("transform", `translate(${126 + Math.cos(a) * 19} ${68 + Math.sin(a) * 26})`);
      });

      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [still]);

  return (
    <svg ref={svg} viewBox="0 0 200 200" className={`overflow-visible ${className}`} aria-hidden="true">
      <ellipse data-j="shadow" rx="24" ry="3.500" fill="#000" opacity="0" />
      {doing === "code" && (
        <g>
          <path d="M84 156h22M86 156v34M104 156v34M84 156l-3-30" stroke="var(--muted)" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M122 140h52M168 140v50M128 140v50" stroke="var(--muted)" strokeWidth="4" fill="none" />
          <path d="M128 138h24l12-24" stroke="var(--ink)" strokeWidth="3.500" fill="none" strokeLinecap="round" />
        </g>
      )}

      <g data-j="man">
        {/* far side first, so the near arm and leg pass in front */}
        <Leg n={2} far />
        <g data-j="torso">
          <Arm n={2} far />
        </g>
        <Leg n={1} />
        <g data-j="torso">
          <path d="M-7 2C-9-12-10-28-7-35Q0-41 7-35C11-27 8-10 7 2Z" fill="var(--accent)" />
          <path d="M-7.500-2h15v6h-15z" fill="#1c2233" />
          <path d="M-3-39h6v6h-6z" fill={SKIN} />
          <g data-j="head">
            <path d="M-9-10c0-13 17-13 18-3l3 6-3 1.500c0 7-3 9.500-8 9.500-7 0-10-6-10-14z" fill={SKIN} />
            <path d="M2 1q6 1 8-6l-3 2-5-1q-3 2-4 2 1 3 4 3z" fill={HAIR} />
            {/* curls, with a light rim so they show on the dark theme */}
            <g stroke="var(--muted)" strokeWidth="1.600" fill={HAIR}>
              <circle cx="-8" cy="-11" r="5" /><circle cx="-7" cy="-18" r="5.500" /><circle cx="0" cy="-21" r="6.500" /><circle cx="7" cy="-18" r="5" />
            </g>
            <g fill={HAIR}>
              <circle cx="-5" cy="-15" r="6" /><circle cx="1" cy="-18" r="6" /><circle cx="-8" cy="-7" r="3.500" />
            </g>
            <path d="M2-12h8v4q-1 3-4 3t-4-4zM2-11l-9 1" fill={HAIR} stroke={HAIR} strokeWidth="1.200" />
            {doing === "graduate" && (
              <g data-j="cap">
                <path d="M-13-24l13-6 14 6-14 6z" fill="var(--ink)" />
                <path d="M-6-21v5h12v-5M12-24v11" stroke="var(--ink)" strokeWidth="2" fill="var(--ink)" />
              </g>
            )}
          </g>
          <Arm n={1}>
            <g data-j="held">
              {doing === "graduate" && (
                <g transform="translate(0 24) rotate(110)">
                  <rect x="-14" y="-9" width="28" height="18" rx="2" fill="var(--ink)" />
                  {label(0, 3.500, "VGU", 9, "var(--bg)")}
                </g>
              )}
              {doing === "mail" && (
                <g transform="translate(0 24) rotate(115)">
                  <path d="M-12-8h24v16h-24zM-12-8l12 9 12-9" fill="var(--surface)" stroke="var(--ink)" strokeWidth="1.600" />
                </g>
              )}
            </g>
          </Arm>
        </g>
      </g>

      <Grip n={2} far />
      <Grip n={1} />

      {doing === "juggle" && (
        <g data-j="held">
          {["Go", "JS", "C"].map((name) => (
            <g key={name} data-j="balls">
              <circle r="8" fill="var(--accent)" />
              {label(0, 3, name, 8, "var(--bg)")}
            </g>
          ))}
        </g>
      )}
      <g data-j="flycap" opacity="0">
        <path d="M-13 0l13-6 14 6-14 6z" fill="var(--ink)" />
      </g>
      <g data-j="rocket" opacity="0">
        <path d="M0-18q9 9 4 24h-8q-5-15 4-24z" fill="var(--surface)" stroke="var(--ink)" strokeWidth="1.800" />
        <path d="M-4 3l-6 9 8-4M4 3l6 9-8-4" fill="var(--accent)" />
        <path d="M-2 8l2 12 2-12z" fill="var(--accent-2)" />
      </g>
      <g data-j="plane" opacity="0">
        <path d="M-12 0l24-9-10 22-4-9z" fill="var(--surface)" stroke="var(--ink)" strokeWidth="1.800" />
      </g>
    </svg>
  );
}
