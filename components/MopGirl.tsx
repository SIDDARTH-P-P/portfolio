"use client";
// @refresh reset  (the drawing is moved by hand, so start it afresh after every edit)

/**
 * A small comic story under the header. A cleaner mops the dust off the name, from right to
 * left. While she walks back, a prankster sneaks in and throws new dust over it. She goes
 * for him: they scrap (she swings, he ducks, he flings dust at her, she swats him), and she
 * finishes it with a kick that sends him flying. Then it all starts again.
 * She is drawn on top of the page, so the header stays its own size.
 */
import { useEffect, useRef } from "react";

const SKIN = "#c68a5e";
const SKIN_DARK = "#a86f48";
const HAIR = "#1d1418";
const KURTA = "#d9477f";
const KURTA_DARK = "#b03465";
const PANTS = "#5b4a86";
const PANTS_DARK = "#443766";

// the story, in seconds from the start of each round
const CLEANED = 7; // she has mopped from right to left
const WALK_BACK = 7.8;
const SNEAK = 8; // he creeps in while her back is to him
const THROW = 9; // dust flies
const THROWN = 11;
const SPOTTED = 11.4; // she is home, turns and sees him
const CHARGE = 12.1;
const FIGHT = 13;
const KICK = 16.9; // she draws her leg back
const LANDS = 17.3; // and connects: off he flies
const RETREAT = 18.7; // she goes back to her place
const CYCLE = 20.4;
const SWINGS = [13, 15, 15.95]; // the first one he ducks, the other two land
const FLING = [14, 15]; // he throws dust in her face
const STEP = 10; // how far a foot lands ahead and leaves behind

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (u: number) => u * u * (3 - 2 * u);
type Point = [number, number];

/** A two-part limb from `a` whose end rests on `b`: returns the path through the joint. */
function limb(a: Point, b: Point, upper: number, lower: number, bend: 1 | -1) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.max(Math.abs(upper - lower) + 0.1, Math.min(upper + lower - 0.1, Math.hypot(dx, dy)));
  const aim = Math.atan2(dy, dx) + bend * Math.acos((upper * upper + d * d - lower * lower) / (2 * upper * d));
  const joint: Point = [a[0] + Math.cos(aim) * upper, a[1] + Math.sin(aim) * upper];
  return `M${a[0]} ${a[1]}L${joint[0].toFixed(1)} ${joint[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
}

export function MopName({ name }: { name: string }) {
  const text = useRef<HTMLParagraphElement>(null);
  const grime = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const svg = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const root = svg.current!;
    const q = (id: string) => root.querySelector<SVGElement>(`[data-g="${id}"]`)!;
    const parts = Object.fromEntries(
      ["kid", "kidLeg0", "kidLeg1", "kidFoot0", "kidFoot1", "kidArm", "kidHand", "girl", "body", "head", "braid", "leg0", "leg1", "foot0", "foot1", "arm0", "arm1", "sleeve0", "sleeve1", "hand0", "hand1", "handle", "handleLight", "mop", "strings", "shadow"].map((id) => [id, q(id)])
    );
    const set = (id: string, attr: string, value: string) => parts[id].setAttribute(attr, value);
    const ctx = canvas.current!.getContext("2d")!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = 0;
    let height = 0;
    // mode: 0 gone, 1 drifting down, 2 lying on the letters, 3 knocked off
    let specks: { x: number; y: number; r: number; tone: string; mode: number; age: number; vx: number; vy: number; px: number; py: number }[] = [];

    const measure = () => {
      width = text.current!.offsetWidth;
      height = text.current!.offsetHeight;
      const ratio = window.devicePixelRatio || 1;
      const c = canvas.current!;
      c.width = (width + 120) * ratio;
      c.height = 100 * ratio;
      c.style.width = `${width + 120}px`;
      c.style.height = "100px";
      ctx.setTransform(ratio, 0, 0, ratio, 60 * ratio, 8 * ratio);
      // the same scatter every time, thicker along the tops of the letters
      let seed = 7;
      const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      specks = Array.from({ length: Math.round(width * 1.5) }, () => {
        const y = random() ** 1.6 * height;
        return { x: random() * width, y, r: 0.35 + random() ** 3 * 1.5, tone: ["#b7a284", "#8f7c62", "#d4c3a6"][Math.floor(random() * 3)], mode: 2, age: 0, vx: 0, vy: 0, px: 0, py: 0 };
      });
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(text.current!);

    let frame = 0;
    let last = performance.now();
    let time = 0;
    let reached = Infinity; // how far left the mop has cleaned: the name starts dusty
    let lastBody = 0;
    let lastMop = 0;
    let walking = 0;
    let drag = 0;

    /** One leg's place in a stride: planted while the body passes, then swinging through. */
    const step = (stride: number, i: number) => {
      const u = (stride + i * 0.5) % 1;
      const swing = u < 0.5 ? 0 : (u - 0.5) * 2;
      return {
        swing,
        along: u < 0.5 ? -STEP + 4 * STEP * u : STEP - 2 * STEP * ease(swing),
        lift: Math.sin(swing * Math.PI) * 7,
      };
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000) || 0.016;
      last = now;
      if (!still) time += dt;
      const t = time % CYCLE;
      const small = window.innerWidth < 640;
      const size = small ? 0.43 : 0.54;
      const floor = small ? 66 : 84;

      // --- where she is, and what her mop is doing ---
      const home = width + 34 * size;
      const stop = width * 0.4; // where he stands his ground
      const near = stop + 58 * size;
      const span = (a: number, b: number) => ease(clamp((t - a) / (b - a)));
      const during = (a: number, b: number) => !still && t >= a && t < b;
      const cleaning = t < CLEANED && !still;
      // one swing: up slowly, down fast, hold
      const start = SWINGS.find((at) => t >= at && t < at + 0.95);
      const swing = start === undefined ? -1 : (t - start) / 0.95;
      const raised = swing < 0 ? 0.35 : swing < 0.55 ? ease(swing / 0.55) : swing < 0.7 ? 1 - ((swing - 0.55) / 0.15) ** 2 : 0;
      const down = swing >= 0.7 ? 1 - (swing - 0.7) / 0.3 : 0; // just landed
      const duck = start === SWINGS[0] ? Math.sin(clamp((swing - 0.4) / 0.55) * Math.PI) : 0;
      const hit = start !== undefined && start !== SWINGS[0] ? down : 0;
      const flung = during(FLING[0], FLING[1]) ? Math.sin(clamp((t - FLING[0] - 0.25) / 0.75) * Math.PI) : 0;
      const lunge = start === undefined ? 0 : (1 - raised) * clamp((swing - 0.5) * 5);

      // the kick: leg back, snap forward, hold, put it down
      const windUp = span(KICK, KICK + 0.25) * (1 - span(LANDS - 0.1, LANDS));
      const kick = span(LANDS - 0.1, LANDS) * (1 - span(LANDS + 0.45, LANDS + 0.8));
      const kickStep = span(KICK, LANDS) * (1 - span(RETREAT - 0.4, RETREAT));

      const bodyX =
        t < CLEANED ? home - span(0.4, CLEANED - 0.3) * (width - 2)
        : t < SPOTTED ? home - (1 - span(WALK_BACK, SPOTTED)) * (width - 2)
        : t < CHARGE ? home
        : t < RETREAT ? home + (near - home) * span(CHARGE, FIGHT) + (flung * 9 - lunge * 7) * size - kickStep * 14 * size
        : near + (home - near) * span(RETREAT, CYCLE - 0.2);
      const pressed = still ? 1 : cleaning ? clamp(t / 0.4) : clamp(1 - (t - CLEANED) / 0.5);
      const scrub = cleaning && t > 0.4 ? Math.sin(t * 9) * 5 : 0;
      const mopX = bodyX - 34 * size + scrub;
      const mopY = height * 0.55 + (1 - pressed) * 22 + (cleaning ? Math.abs(Math.cos(t * 9)) * 1.4 : 0);
      const fighting = still ? 0 : clamp((t - CHARGE) / 0.5) * clamp((RETREAT - t) / 0.3);
      const cross = during(SPOTTED, RETREAT);
      const speed = (bodyX - lastBody) / dt;
      lastBody = bodyX;
      walking += (clamp(Math.abs(speed) / 14) - walking) * (1 - Math.exp(-dt * 8));
      // where she is in her stride comes from where she is, so feet never slide
      // going back to her place she turns round and walks facing the way she goes
      const turned = during(WALK_BACK, SPOTTED) || during(RETREAT, CYCLE - 0.2) ? -1 : 1;
      const stride = ((((-turned * bodyX) / (4 * STEP * size)) % 1) + 1) % 1;
      drag += (Math.max(-7, Math.min(7, ((mopX - lastMop) / dt) * -0.05)) - drag) * (1 - Math.exp(-dt * 10));
      lastMop = mopX;

      // --- the girl, in her own coordinates: feet on y = 0, facing left ---
      const bob = -Math.abs(Math.sin(stride * Math.PI * 2)) * 2.2 * walking - Math.sin(time * 2.4) * 0.5;
      // she leans into the strokes
      const lean = cleaning ? -5 + Math.sin(t * 9) * 2.5 : -1 - (during(KICK, RETREAT) ? 0 : (1 - raised) * 13 * fighting) + flung * 16 + kick * 16 - windUp * 6;
      set("girl", "transform", `translate(${bodyX.toFixed(2)} ${floor}) scale(${size * turned} ${size})`);
      set("body", "transform", `translate(0 ${bob}) rotate(${lean} 2 -42)`);
      const look = cleaning ? 12 + Math.sin(t * 9) * 2 : flung > 0.1 ? 14 + Math.sin(t * 26) * 9 : cross ? -5 : t < WALK_BACK ? 16 : 2;
      set("head", "transform", `rotate(${look} 0 -74)`);
      set("braid", "transform", `rotate(${-drag * 2.2 + Math.sin(stride * Math.PI * 2) * 7 * walking + Math.sin(time * 2) * 2} 8 -80)`);
      for (const i of [0, 1]) {
        const { swing, along, lift } = step(stride, i);
        const rest = i ? 7 : -5;
        const foot: Point = [rest + (along + (i ? 2 : 0) - rest) * walking, -4 - lift * walking];
        // the front leg does the kicking
        if (i === 0) {
          foot[0] += (24 * windUp - 36 * kick);
          foot[1] -= 14 * windUp + 30 * kick;
        }
        set(`leg${i}`, "d", limb([i ? 4 : -1, -43 + bob], foot, 20.5, 20.5, 1));
        // the toe dips as the foot leaves the floor and lifts before the heel lands
        set(`foot${i}`, "transform", `translate(${foot[0]} ${foot[1]}) rotate(${-Math.sin(swing * Math.PI * 2) * 16 * walking + (i === 0 ? kick * 55 : 0)})`);
      }

      // at rest or on the letters, blended into the swing when she is fighting
      const rest: Point = [(mopX - bodyX) / size, (mopY - floor) / size];
      // chasing him off, she shakes the mop over her head
      const shake = during(LANDS + 0.8, RETREAT) ? 0.75 + Math.sin(t * 15) * 0.2 : during(KICK, LANDS + 0.8) ? 0.45 : raised;
      const strike: Point = [-58 + 46 * shake, -66 - 58 * shake];
      const head: Point = [rest[0] + (strike[0] - rest[0]) * fighting, rest[1] + (strike[1] - rest[1]) * fighting];
      const grip: Point = [-15 + scrub * 0.5 - lunge * 6 * fighting, -54 + bob + (1 - pressed) * 6 * (1 - fighting)];
      const length = Math.hypot(head[0] - grip[0], head[1] - grip[1]) || 1;
      const ux = (grip[0] - head[0]) / length;
      const uy = (grip[1] - head[1]) / length;
      const upper: Point = [grip[0] - ux * 23, grip[1] - uy * 23];
      const end: Point = [grip[0] + ux * 16, grip[1] + uy * 16];
      const stick = `M${head[0]} ${head[1]}L${end[0]} ${end[1]}`;
      set("handle", "d", stick);
      set("handleLight", "d", stick);
      // far shoulder, near shoulder
      const shoulders: Point[] = [[-3, -68 + bob], [4, -66 + bob]];
      [upper, grip].forEach((hand, i) => {
        const path = limb(shoulders[i], hand, 17, 17, -1);
        set(`arm${i}`, "d", path);
        set(`sleeve${i}`, "d", path.split("L").slice(0, 2).join("L")); // shoulder to elbow
        set(`hand${i}`, "transform", `translate(${hand[0]} ${hand[1]})`);
      });

      // mop head: a clamp across the end of the handle, cotton strings trailing from it
      set("mop", "transform", `translate(${head[0]} ${head[1]})`);
      const sag = 7 * (1 - pressed);
      let strings = "";
      for (let i = 0; i < 9; i++) {
        const x = -10 + i * 2.5;
        const flick = Math.sin(time * 11 + i * 1.7) * (cleaning ? 1.2 : 0.4);
        strings += `M${x} 0q${x * 0.25 + drag * 0.5} ${-4 + sag} ${x * 0.45 + drag + flick} ${-7 + sag * 2 + (i % 3)}`;
      }
      set("strings", "d", strings);
      set("shadow", "transform", `translate(${bodyX} ${floor + 1}) scale(${size})`);

      // --- the prankster: creeps in, throws, stands and fights, runs ---
      const throwing = during(THROW, THROWN);
      const thrown = -4 + (width + 8) * clamp((t - THROW) / (THROWN - THROW - 0.1));
      const from = small ? -40 : -80;
      const flight = clamp((t - LANDS) / 1.1); // how far through the air he is
      const kidX =
        t < THROW ? from + (-10 - from) * span(SNEAK, THROW)
        : t < THROWN ? -10 + (stop + 10) * span(THROW, THROWN)
        : t < LANDS ? stop - hit * 11 * size
        : stop + (from - stop - 60) * flight;
      const kidSize = size * 0.95;
      const facing = 1;
      const here = during(SNEAK, LANDS + 1.1);
      parts.kid.setAttribute("opacity", here ? String(Math.min(1, (t - SNEAK) / 0.3, (LANDS + 1.1 - t) / 0.3)) : "0");
      // he hops to tease her, crouches under the first swing and reels from the others
      const taunt = during(THROWN, FIGHT) ? Math.abs(Math.sin(t * 9)) * 6 : 0;
      set("kid", "transform", `translate(${kidX} ${floor - (hit * 6 + taunt + Math.sin(flight * Math.PI * 0.85) * 62) * size}) scale(${kidSize * facing} ${kidSize * (1 - duck * 0.34)}) rotate(${-hit * 18 + duck * 10 - flight * 115} 0 -40)`);
      const kidStride = ((((facing * kidX) / (4 * STEP * kidSize)) % 1) + 1) % 1;
      for (const i of [0, 1]) {
        const { along, lift } = step(kidStride, i);
        const foot: Point = [-along, -3 - lift * 1.3];
        if (flight > 0) {
          // legs thrown up in front of him
          foot[0] = 18 + i * 8 + Math.sin(t * 22 + i * 3) * 5;
          foot[1] = -22 - i * 9;
        }
        set(`kidLeg${i}`, "d", limb([0, -34], foot, 16.5, 16.5, -1));
        set(`kidFoot${i}`, "transform", `translate(${foot[0]} ${foot[1]})`);
      }
      const flinging = throwing || during(FLING[0], FLING[0] + 0.7);
      const arm = flinging ? Math.sin(t * 9) : -0.6;
      const hand: Point =
        flight > 0 ? [16, -62 + Math.sin(t * 24) * 12]
        : during(FIGHT, KICK) && !flinging ? [13, -74 + Math.sin(t * 17) * 3] // guarding his head
        : during(THROWN, FIGHT) ? [14, -70 + Math.sin(t * 12) * 8] // pulling faces at her
        : [11 + arm * 6, -52 - Math.max(0, arm) * 20];
      set("kidArm", "d", limb([1, -52], hand, 13, 13, 1));
      set("kidHand", "transform", `translate(${hand[0]} ${hand[1]})`);

      // --- dust on the name ---
      if (still || t >= THROW) reached = Infinity;
      if (cleaning && t > 0.4) reached = Math.min(reached, mopX - 4);
      const dirtyUpTo = still ? 0 : t >= THROW && t < THROWN ? thrown : reached;
      const edge = Math.max(0, Math.min(width, dirtyUpTo));
      grime.current!.style.clipPath = `inset(0 ${width - edge}px 0 0)`;
      grime.current!.style.opacity = still ? "0" : "1";

      ctx.clearRect(-60, -8, width + 120, 100);
      for (const s of specks) {
        if (still) break;
        if (cleaning && (s.mode === 1 || s.mode === 2) && s.x > reached) {
          Object.assign(s, { mode: 3, age: 0, px: s.x, py: s.y, vx: (Math.random() - 0.35) * 26, vy: -Math.random() * 16 });
        }
        if (throwing && (s.mode === 0 || s.mode === 3) && s.x < thrown) Object.assign(s, { mode: 1, age: 0 });
        if (s.mode === 0) continue;
        let x = s.x;
        let y = s.y;
        let alpha = 0.85;
        if (s.mode === 1) {
          s.age += dt;
          const u = s.age / 0.45;
          if (u >= 1) s.mode = 2;
          else {
            y -= (1 - u * u) * 12;
            alpha *= u;
          }
        } else if (s.mode === 3) {
          s.age += dt;
          s.vy += 70 * dt;
          s.px += s.vx * dt;
          s.py += s.vy * dt;
          if (s.age > 1.1) {
            s.mode = 0;
            continue;
          }
          x = s.px;
          y = s.py;
          alpha = 1 - s.age / 1.1;
        }
        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.tone;
        ctx.beginPath();
        ctx.arc(x, y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      /** A handful of dust from his hand to a point. */
      const throwDust = (tx: number, ty: number) => {
        const sx = kidX + hand[0] * kidSize;
        const sy = floor + hand[1] * kidSize;
        for (let i = 0; i < 16; i++) {
          const u = (time * 2.2 + i / 16) % 1;
          ctx.globalAlpha = 0.95 * (1 - u * 0.4);
          ctx.fillStyle = i % 2 ? "#b7a284" : "#d4c3a6";
          ctx.beginPath();
          ctx.arc(sx + (tx - sx) * u + Math.sin(i * 7) * 7 * u, sy + (ty - sy) * u - Math.sin(u * Math.PI) * 8 + Math.cos(i * 5) * 5 * u, 1.9 - u * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
      };
      const herHead = floor - 82 * size;
      if (throwing) throwDust(thrown, height * 0.7);
      if (during(FLING[0], FLING[0] + 0.7)) throwDust(bodyX - 6 * size, herHead);
      ctx.lineCap = "round";
      // a cloud round her face, so she coughs
      if (flung > 0) {
        ctx.fillStyle = "#c9b896";
        for (let i = 0; i < 9; i++) {
          ctx.globalAlpha = flung * 0.55;
          ctx.beginPath();
          ctx.arc(bodyX - 6 * size + Math.cos(i * 2.1) * (6 + flung * 8), herHead + Math.sin(i * 2.1) * (4 + flung * 6), 2 + (i % 3), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // the rush of air behind each swing
      if (swing >= 0.55 && swing < 0.85) {
        ctx.globalAlpha = 0.7 * (1 - Math.abs(swing - 0.68) / 0.17);
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.4;
        for (const r of [30, 36]) {
          ctx.beginPath();
          ctx.arc(bodyX - 15 * size, floor - 56 * size, r * size * 1.3, Math.PI * 1.05, Math.PI * 1.55);
          ctx.stroke();
        }
      }
      // stars where the mop lands on him
      if (hit > 0) {
        const cx = kidX + 2 * kidSize;
        const cy = floor - 76 * kidSize;
        ctx.globalAlpha = hit;
        ctx.strokeStyle = "#ffd36b";
        ctx.lineWidth = 1.8;
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2;
          const r = 6 + (1 - hit) * 11;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
          ctx.lineTo(cx + Math.cos(a) * (r + 5), cy + Math.sin(a) * (r + 5));
          ctx.stroke();
        }
      }
      // the bang where her foot lands
      if (during(LANDS, LANDS + 0.35)) {
        const u = (t - LANDS) / 0.35;
        const cx = stop + 8 * size;
        const cy = floor - 40 * size;
        ctx.globalAlpha = 1 - u;
        for (const [r, n, tone] of [[9, 8, "#ffffff"], [16, 11, "#ffd36b"]] as const) {
          ctx.strokeStyle = tone;
          ctx.lineWidth = 2.2;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(a) * (r * u + 3), cy + Math.sin(a) * (r * u + 3));
            ctx.lineTo(cx + Math.cos(a) * (r * u + r), cy + Math.sin(a) * (r * u + r));
            ctx.stroke();
          }
        }
      }
      // she sees him
      if (during(SPOTTED, CHARGE)) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#ffd36b";
        ctx.font = "900 15px sans-serif";
        ctx.fillText("!", bodyX - 20 * size, floor - 100 * size);
      }
      // a glint on the letters she has just done
      if (cleaning && t > 0.6) {
        for (let i = 0; i < 3; i++) {
          const u = (time * 1.3 + i / 3) % 1;
          const x = Math.min(width, reached + 9 + i * 13);
          const y = 2 + ((i * 7) % Math.max(4, height - 4));
          const r = Math.sin(u * Math.PI) * 3.4;
          ctx.globalAlpha = Math.sin(u * Math.PI);
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.moveTo(x, y - r);
          ctx.quadraticCurveTo(x, y, x + r, y);
          ctx.quadraticCurveTo(x, y, x, y + r);
          ctx.quadraticCurveTo(x, y, x - r, y);
          ctx.quadraticCurveTo(x, y, x, y - r);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
    };
  }, [name]);

  const type = "whitespace-nowrap font-mono text-xs font-semibold uppercase leading-tight tracking-widest sm:text-sm";

  return (
    <div className="relative w-fit max-w-full">
      <p ref={text} className={`relative text-ink ${type}`}>
        {name}
        {/* the dirty coat over the letters, wiped away from the right */}
        <span ref={grime} aria-hidden="true" className="absolute inset-0 opacity-0" style={{ color: "#8c7a60" }}>
          {name}
        </span>
      </p>
      <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute -left-[60px] -top-2 max-w-none" />
      <svg ref={svg} aria-hidden="true" width="1" height="1" fill="none" className="pointer-events-none absolute left-0 top-0 overflow-visible">
        <defs>
          <linearGradient id="kurta" x1="0" x2="1">
            <stop offset="0" stopColor="#e65e95" />
            <stop offset="0.55" stopColor={KURTA} />
            <stop offset="1" stopColor={KURTA_DARK} />
          </linearGradient>
        </defs>
        <ellipse data-g="shadow" rx="22" ry="3" fill="#000" opacity="0.3" />
        {/* the prankster, facing right, with his bag of dust */}
        <g data-g="kid" opacity="0">
          <path data-g="kidLeg0" stroke="#1f6f78" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
          <path data-g="kidFoot0" d="M-4 3q0-6 5-6q7 1 8 6z" fill="#2a2320" />
          <path d="M-10-54q10-6 19 0l1 22q-10 4-20 0z" fill="#f2a93b" />
          <path d="M-10-36q10 3 20 0v6h-20z" fill="#1f6f78" />
          <path data-g="kidLeg1" stroke="#2a8a94" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
          <path data-g="kidFoot1" d="M-4 3q0-6 5-6q7 1 8 6z" fill="#3a302c" />
          <path d="M-9-48q-10 6-9 14q8 5 14 0q1-9-5-14z" fill="#8a7354" stroke="#d4c3a6" strokeWidth="1" />
          <circle cx="1" cy="-66" r="11" fill="#b97c57" />
          <path d="M-11-68q0-12 12-12q10 0 11 9l8 3l-9 1q-10-4-22-1z" fill="#e2542c" />
          <circle cx="6" cy="-67" r="1.600" fill="#1d1418" />
          <path d="M3-61q5 4 8-1q-4 1-8 1z" fill="#fff" stroke="#5a2430" strokeWidth="0.900" />
          <path data-g="kidArm" stroke="#b97c57" strokeWidth="5.500" strokeLinecap="round" strokeLinejoin="round" />
          <circle data-g="kidHand" r="3.600" fill="#b97c57" />
        </g>
        <g data-g="girl">
          {/* far leg, near leg, far arm: the body goes over them */}
          <path data-g="leg0" stroke={PANTS_DARK} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
          <g data-g="foot0">
            <path d="M-9 4q0-5 6-6l6-2q3 1 3 4l-1 4z" fill="#3a2730" />
            <path d="M-9 4h14" stroke="#171013" strokeWidth="1.600" strokeLinecap="round" />
          </g>
          <path data-g="leg1" stroke={PANTS} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
          <g data-g="foot1">
            <path d="M-9 4q0-5 6-6l6-2q3 1 3 4l-1 4z" fill="#4b3240" />
            <path d="M-9 4h14" stroke="#171013" strokeWidth="1.600" strokeLinecap="round" />
          </g>
          <g>
          <path data-g="arm0" stroke={SKIN_DARK} strokeWidth="5.800" strokeLinecap="round" strokeLinejoin="round" />
          <path data-g="sleeve0" stroke={KURTA_DARK} strokeWidth="8.400" strokeLinecap="round" />
          </g>
          <g data-g="body">
            {/* kurta, full and rounded, with its folds */}
            <path d="M-5-73q8-4 13 1q8 8 8 20q0 8-1 12l4 13q-15 6-32 1l1-12q-9-6-7-16q3-4 6-7q1-8 8-12z" fill="url(#kurta)" />
            <path d="M9-62q4 10 2 20M3-38q2 6 2 11M-7-37l-2 9" stroke="#8f2852" strokeWidth="0.900" opacity="0.55" />
            <path d="M-13-29q15 5 31-1" stroke="#f2c14e" strokeWidth="1.400" />
            {/* apron */}
            <path d="M-10-55q-7 6-4 14l-1 18q9 2 17 0l1-30q-7-1-13-2z" fill="#eeeae4" />
            <path d="M-12-39q6 2 12 1l-1 9q-5 2-10 0z" stroke="#c4bbb2" strokeWidth="0.800" />
            <path d="M2-52q7 0 13 3" stroke="#eeeae4" strokeWidth="2.200" />
            {/* braid down her back */}
            <g data-g="braid">
              <path d="M7-80q11 5 10 17q0 8-2 13" stroke="var(--muted)" strokeWidth="7" strokeLinecap="round" fill="none" />
              <path d="M7-80q11 5 10 17" stroke={HAIR} strokeWidth="5.500" strokeLinecap="round" />
              <path d="M17-63q0 8-2 13" stroke={HAIR} strokeWidth="4" strokeLinecap="round" />
              <path d="M10-78l5 3M13-72l6 2M14-65l6 1M14-58l5 1" stroke="#4a343c" strokeWidth="1" strokeLinecap="round" />
              <path d="M13-50l5 1" stroke="#f2c14e" strokeWidth="2.400" strokeLinecap="round" />
            </g>
            <path d="M-3-74h7v7q-3 2-7 0z" fill={SKIN_DARK} />
            <g data-g="head">
              {/* face in profile */}
              <path d="M-7-90q8-6 14 0q4 6 1 11q-3 7-9 7q-6 0-7-5l-1.500-1l1.500-1.500l-3-1.500l2.500-3.500z" fill={SKIN} />
              {/* hair, parted, gathered at the nape */}
              <path d="M-8-87q0-10 10-10q11 0 11 11q0 8-6 9q-1-8-5-9q-1 3-3 2q0-6-3-5q-2 2-4 2z" fill={HAIR} stroke="var(--muted)" strokeWidth="0.800" />
              <path d="M-2-95q6-1 10 5" stroke="#4a343c" strokeWidth="1" />
              <path d="M-7-86.500q2-1.500 4.500-0.500" stroke={HAIR} strokeWidth="1" strokeLinecap="round" />
              <ellipse cx="-4.500" cy="-83.800" rx="1.300" ry="1" fill={HAIR} />
              <path d="M-8-77q2.500 1.500 4.500 0" stroke="#8c3045" strokeWidth="1.300" strokeLinecap="round" />
              <ellipse cx="-2" cy="-79.500" rx="2.200" ry="1.400" fill="#d9736f" opacity="0.4" />
              <ellipse cx="4" cy="-82" rx="1.800" ry="2.600" fill={SKIN_DARK} />
              <circle cx="4" cy="-78.500" r="1.200" fill="#f2c14e" />
              <circle cx="-3" cy="-89" r="0.900" fill="#c22f4f" />
            </g>
          </g>
          {/* mop, held in front of her */}
          <path data-g="handle" stroke="#8a6434" strokeWidth="3.400" strokeLinecap="round" />
          <path data-g="handleLight" stroke="#d9b578" strokeWidth="1.200" strokeLinecap="round" />
          <g data-g="mop">
            <g transform="scale(1.3)">
              <path data-g="strings" stroke="#e8e2d6" strokeWidth="1.400" strokeLinecap="round" />
              <rect x="-11" y="-1.500" width="22" height="4" rx="1.500" fill="#4f5663" />
            </g>
          </g>
          <g data-g="hand0">
            <circle r="3.600" fill={SKIN_DARK} />
            <path d="M-3.500-1.200h6M-3.500 1.200h6" stroke="#7d4f33" strokeWidth="0.600" />
          </g>
          <path data-g="arm1" stroke={SKIN} strokeWidth="5.800" strokeLinecap="round" strokeLinejoin="round" />
          <path data-g="sleeve1" stroke={KURTA} strokeWidth="8.400" strokeLinecap="round" />
          <g data-g="hand1">
            <circle r="3.600" fill={SKIN} />
            <path d="M-3.500-1.200h6M-3.500 1.200h6" stroke="#7d4f33" strokeWidth="0.600" />
          </g>
        </g>
      </svg>
    </div>
  );
}
