"use client";

/**
 * A worker on a scaffold plank, repairing the headline.
 * The letters of ENGINEER sit crooked (tilted, sunk). He walks under each one and taps it back into line
 * with a mallet; sparks fly and a tick pops up. When the word is straight he checks it, then a gust knocks
 * the letters crooked again and he works back the other way.
 * The pose is solved with two-bone IK from hand and foot targets, so elbows and knees bend properly.
 */
import { useEffect, useRef } from "react";

type V = [number, number];

const G = 70; // the plank he stands on, in scene units (the scene is 84 units high)
const LB = 24; // where the bottoms of the letters are
const LETTERS = 8; // E N G I N E E R
const TILT = [-1.6, 1.2, -1, 1.8, -1.4, 1.2, -1.8, 1.4]; // degrees
const SINK = [5, -3, 6, -4, 5, -6, 4, -3]; // text units (+ is down)
const SKIN = "#e3a574";

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const mix = (a: V, b: V, t: number): V => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

/** Two-bone limb: where the middle joint (elbow or knee) goes, and where the end really lands. */
function limb(a: V, target: V, l1: number, l2: number, pref: V): { joint: V; end: V } {
  const dx = target[0] - a[0];
  const dy = target[1] - a[1];
  const d = clamp(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.5, l1 + l2 - 0.05);
  const base = Math.atan2(dy, dx);
  const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const options = [1, -1].map((s) => [a[0] + Math.cos(base + s * A) * l1, a[1] + Math.sin(base + s * A) * l1] as V);
  const score = (j: V) => (j[0] - a[0]) * pref[0] + (j[1] - a[1]) * pref[1];
  return { joint: score(options[0]) >= score(options[1]) ? options[0] : options[1], end: [a[0] + Math.cos(base) * d, a[1] + Math.sin(base) * d] };
}

type Phase = { d: number; begin?: () => void; step: (u: number, t: number) => void };

export function LetterFixer() {
  const wrap = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const el = useRef<Record<string, SVGElement | null>>({});
  const reg = (name: string) => (node: SVGElement | null) => {
    el.current[name] = node;
  };

  useEffect(() => {
    const e = el.current as Record<string, SVGElement>;
    const svg = svgRef.current!;
    const box = wrap.current!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const set = (name: string, attr: string, value: string | number) => e[name].setAttribute(attr, String(value));

    const dim = { W: 330, xs: 20, xe: 310, k: 1, ts: 1 };
    // each letter: how crooked it is now (m), its speed, where it is heading, and where it stands
    const letters = Array.from({ length: LETTERS }, () => ({ m: 1, v: 0, mt: 1, cx: 0, kicked: false }));
    let word: SVGTextElement | null = null;

    // ---- put the scene under the last line of the headline, and find each letter ----
    const layout = () => {
      const line = Array.from(document.querySelectorAll<SVGSVGElement>("h1 svg")).pop();
      if (!line) return;
      box.style.marginTop = "0px";
      const s = svg.getBoundingClientRect();
      const L = line.getBoundingClientRect();
      if (!s.height || !L.width) return;
      const k = s.height / 84;
      const textW = (L.width * 336) / 362; // not the little square
      const W = Math.ceil(textW / k + 44);
      svg.setAttribute("viewBox", `0 0 ${W} 84`);
      const bottom = L.bottom - (L.height * 2) / 90;
      box.style.marginTop = `${bottom - LB * k - s.top}px`;
      dim.W = W;
      dim.k = k;
      dim.ts = L.width / 362 / k; // one text unit, in scene units
      dim.xs = (L.left - s.left) / k;
      dim.xe = dim.xs + textW / k;

      set("plank", "width", W);
      set("post1", "x", 10);
      set("post2", "x", W - 14);
      S.lx = W - 24;

      word = document.querySelector<SVGTextElement>("#line-two text");
      letters.forEach((l, i) => {
        let mid = ((i + 0.5) * 336) / LETTERS;
        try {
          const ext = word?.getExtentOfChar(i);
          if (ext && ext.width > 1) mid = ext.x + ext.width / 2;
        } catch {
          /* keep the even split */
        }
        l.cx = dim.xs + mid * dim.ts;
      });
    };

    // ---- state ----
    const S = {
      wx: 30, f: 1 as 1 | -1, ph: 0, sgn: 1, moving: false,
      lean: 0, crouch: 0, cloth: 0, time: 0, lastBurst: -1,
      up: 0, head: 0, sad: 0, drop: false, hide: false, climb: false, rock: 0, lx: 300, tear: 0, eye: [0, 0] as V,
      gN: undefined as number | undefined, gF: undefined as number | undefined,
      nL: undefined as V | undefined, fL: undefined as V | undefined,
      nW: undefined as V | undefined, fW: undefined as V | undefined,
    };
    const setWx = (x: number) => {
      const dx = x - S.wx;
      if (Math.abs(dx) > 1e-4) {
        S.ph += Math.abs(dx) * 0.314;
        S.sgn = dx * S.f >= 0 ? 1 : -1;
        S.moving = true;
      }
      S.wx = x;
    };
    const SPEED = 50;
    const walkTime = (dx: number) => Math.abs(dx) / SPEED + 0.1;

    const burst = (x: number, y: number, n: number, colours: string[], far = 20, fall = 8, size = 3) => {
      const k = dim.k;
      for (let i = 0; i < n; i++) {
        const dot = document.createElement("span");
        dot.style.cssText = `position:absolute;left:${x * k}px;top:${y * k}px;width:${size}px;height:${size}px;border-radius:9px;pointer-events:none;background:${colours[i % colours.length]}`;
        box.appendChild(dot);
        const a = -Math.PI * (0.05 + 0.9 * Math.random());
        const r = far * (0.4 + Math.random()) * k * 0.6;
        dot.animate(
          [{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r + fall * k}px) scale(0.4)`, opacity: 0 }],
          { duration: 420 + Math.random() * 300, easing: "cubic-bezier(.2,.7,.4,1)" }
        ).onfinish = () => dot.remove();
      }
    };
    const glint = (x: number, y: number, text = "✓", colour = "var(--accent)") => {
      const star = document.createElement("span");
      star.textContent = text;
      star.style.cssText = `position:absolute;left:${x * dim.k - 6}px;top:${y * dim.k - 8}px;font-size:${13 * Math.max(0.8, dim.k)}px;font-weight:800;line-height:1;color:${colour};pointer-events:none;text-shadow:0 0 6px var(--accent)`;
      box.appendChild(star);
      star.animate(
        [{ transform: "translateY(4px) scale(0.2)", opacity: 0 }, { transform: "translateY(-2px) scale(1.2)", opacity: 1, offset: 0.35 }, { transform: "translateY(-10px) scale(0.9)", opacity: 0 }],
        { duration: 900, easing: "ease-out" }
      ).onfinish = () => star.remove();
    };

    // ---- the script ----
    const round = (dir: 1 | -1): Phase[] => {
      const out: Phase[] = [];
      const order = Array.from({ length: LETTERS }, (_, i) => i);
      if (dir < 0) order.reverse();
      let px = S.wx;

      order.forEach((i) => {
        const sx = clamp(letters[i].cx - dir * 11, 8, dim.W - 16);
        const from = px;
        px = sx;
        let at = 0;
        out.push({
          d: walkTime(sx - from),
          begin: () => { at = S.wx; S.f = sx - at >= 0 ? 1 : -1; if (Math.abs(sx - at) < 2) S.f = dir; },
          step: (u) => { setWx(lerp(at, sx, ease(u))); S.lean = 2; S.cloth = 180; },
        });

        let hits = 0;
        let m0 = 1;
        out.push({
          d: 0.9 * 3 + 0.2, begin: () => { S.f = dir; hits = 0; m0 = Math.max(0.2, letters[i].mt); },
          step: (u, t) => {
            const total = 2.7;
            const n = Math.min(2, Math.floor(Math.min(t, total - 0.001) / 0.9));
            const hu = t >= total ? 1 : (t % 0.9) / 0.9;
            const l = letters[i];
            const sinkNow = SINK[i] * l.m * dim.ts;
            const contact = LB + sinkNow - G + 16; // mallet head sits 16 above the hand
            const rest: V = [S.wx + S.f * 5, -26];
            const windUp: V = [l.cx - dir * 2, contact + 7];
            const strike: V = [l.cx, contact];
            let hand: V;
            if (t >= total) hand = mix(strike, rest, ease(clamp((t - total) / 0.2, 0, 1)));
            else if (hu < 0.55) hand = n === 0 && hu < 0.55 ? mix(rest, windUp, ease(hu / 0.55)) : mix(mix(strike, rest, 0.3), windUp, ease(hu / 0.55));
            else if (hu < 0.68) hand = mix(windUp, strike, Math.pow((hu - 0.55) / 0.13, 2));
            else hand = mix(strike, mix(strike, windUp, 0.35), ease((hu - 0.68) / 0.32));
            S.nW = hand;
            S.fL = [2 - clamp(hu < 0.68 ? hu / 0.68 : 1, 0, 1) * 3, -26 + clamp(hu < 0.68 ? hu / 0.68 : 1, 0, 1) * 2];
            S.lean = lerp(1, 5, ease(hu < 0.68 ? hu / 0.68 : 1));
            S.head = t < total ? -3 - 5 * clamp(S.lean - 1, 0, 4) / 4 : 0;
            S.crouch = clamp(S.lean - 1, 0, 4) * 0.4;
            S.cloth = t < 0.35 ? lerp(180, 0, ease(t / 0.35)) : t >= total ? lerp(0, 180, ease((t - total) / 0.2)) : 0;
            S.gN = 1;
            if (t < total && hu >= 0.68 && hits === n) {
              hits = n + 1;
              l.mt = m0 * (1 - hits / 3);
              l.v -= 4.5; // the knock
              burst(l.cx, LB + sinkNow, 9, ["#ffd21f", "#ff8a1f", "#ffffff"], 22, 8, 2.600);
              if (hits === 3) glint(l.cx, 17);
            }
          },
        });
      });

      // all straight: look along the word
      out.push({
        d: 2.0,
        step: (u, t) => {
          S.f = dir;
          S.lean = -2;
          S.cloth = 180;
          S.nL = [9 + Math.sin(t * 8) * 3, -49];
          if (t - S.lastBurst > 0.18 && u < 0.8) {
            S.lastBurst = t;
            glint(lerp(dir > 0 ? dim.xs : dim.xe, dir > 0 ? dim.xe : dim.xs, u / 0.8), 16 + Math.random() * 5);
          }
        },
      });
      // ---- the story: he climbs up to look at it, everything breaks, he is sad, then he repairs it again ----
      const lastX = px;
      let walkFrom = 0;
      out.push({
        d: walkTime(S.lx + 1 - lastX),
        begin: () => { walkFrom = S.wx; S.f = S.lx + 1 - walkFrom >= 0 ? 1 : -1; },
        step: (u) => { setWx(lerp(walkFrom, S.lx + 1, ease(u))); S.lean = 2; S.cloth = 180; },
      });
      out.push({
        d: 3.0, begin: () => { S.f = 1; },
        step: (u) => {
          S.climb = true; S.hide = true; S.gN = 2; S.gF = 2; S.lean = 9; S.head = -9;
          S.up = 23 * (u < 0.08 ? (u * u) / 0.16 : u - 0.04);
        },
      });
      let crashed = false;
      out.push({
        d: 1.1, begin: () => { crashed = false; },
        step: (u, t) => {
          S.climb = true; S.hide = true; S.up = 23 * 0.96; S.gN = 2; S.gF = 2;
          S.lean = 9; S.head = -9;
          if (t >= 0.2) {
            // everything breaks while he is half way up: he freezes, then flaps
            S.gN = 0; S.gF = 0; S.lean = -9; S.head = -14;
            S.nL = [5 + Math.sin(t * 40) * 1.2, -46];
            S.fL = [3 + Math.sin(t * 38) * 1.2, -46];
          }
          if (t >= 0.2 && !crashed) {
            crashed = true;
            S.rock = 1;
            letters.forEach((l, i) => {
              l.mt = 1.7;
              l.v += i % 2 ? 6 : -6;
              glint(l.cx, 16, i % 2 ? "!" : "?", "var(--accent-2)");
            });
            burst((dim.xs + dim.xe) / 2, 20, 18, ["#2a2a2a", "#ff6b4a", "#6b6b6b"], 70, 14, 3.200);
          }
        },
      });
      out.push({
        d: 0.75,
        step: (u) => {
          S.climb = false; S.hide = true; S.gN = 0; S.gF = 0;
          S.up = 22.1 * (1 - u * u);
          S.lean = -12 + 8 * u;
          const w = S.time * 22;
          S.nL = [4 + Math.cos(w) * 8, -37 + Math.sin(w) * 9];
          S.fL = [2 + Math.cos(w + 3) * 8, -37 + Math.sin(w + 3) * 9];
          if (u >= 1) { S.drop = true; burst(S.wx, G, 10, ["#b9a98a", "#8d7f6a"], 20, 2, 3); S.rock = 0.7; }
        },
      });
      out.push({
        d: 3.2,
        step: (u, t) => {
          const k = ease(clamp(u / 0.2, 0, 1));
          S.hide = true; S.gN = 0; S.gF = 0;
          S.lean = 12 * k;
          S.head = 26 * k;
          S.sad = 1;
          const sob = Math.max(0, Math.sin(t * 7)) * 0.9 * k;
          S.crouch = (3.2 + Math.sin(t * 1.6) * 0.6) * k + Math.max(0, 1 - t / 0.5) * 5;
          S.lean = 14 * k + sob;
          S.nL = [5 + Math.sin(t * 9) * 0.8, -42 + (1 - k) * -4 + sob];
          S.fL = [1, -21];
          if (t - S.lastBurst > 0.26 && u > 0.15) {
            S.lastBurst = t;
            const e = S.eye;
            const tear = document.createElement("span");
            tear.style.cssText = `position:absolute;left:${e[0] * dim.k}px;top:${e[1] * dim.k}px;width:3px;height:5px;border-radius:3px 3px 4px 4px;pointer-events:none;background:#8fd0ff`;
            box.appendChild(tear);
            tear.animate([{ transform: "translateY(0)", opacity: 1 }, { transform: `translateY(${20 * dim.k}px)`, opacity: 0 }], { duration: 800, easing: "ease-in" }).onfinish = () => tear.remove();
          }
        },
      });
      out.push({
        d: 1.6, begin: () => { S.f = 1; },
        step: (u, t) => {
          S.gN = 1;
          if (u < 0.5) {
            // bends down for the mallet lying on the plank
            const k = ease(u / 0.5);
            S.hide = true; S.lean = lerp(12, 28, k); S.crouch = lerp(1.2, 10, k); S.head = lerp(26, 10, k);
            S.nL = mix([5, -44], [12, -5], k);
            S.sad = 1;
          } else {
            S.drop = false;
            const k = ease((u - 0.5) / 0.5);
            S.lean = lerp(28, 2, k); S.crouch = lerp(10, 0, k); S.head = lerp(10, -6 * Math.sin(k * Math.PI * 2), k);
            S.cloth = 180;
            S.sad = 1 - k;
          }
        },
      });
      return out;
    };

    // ---- drawing ----
    const render = () => {
      const lean = S.lean;
      const rad = (lean * Math.PI) / 180;
      const bob = S.moving ? Math.abs(Math.cos(S.ph)) * 1.1 : 0;
      const hipY = -23.4 + S.crouch - bob;
      const shoulder: V = [Math.sin(rad) * 14, hipY - Math.cos(rad) * 14];

      let fa: V;
      let fb: V;
      const stand = (off: number): V => [off + S.crouch * 0.25, 0];
      if (S.moving) {
        // feet stay planted while the body moves over them, then swing forward
        const cyc = S.ph / (Math.PI * 2);
        const foot = (off: number): V => {
          const q = (((cyc + off) % 1) + 1) % 1;
          if (q < 0.6) return [S.sgn * lerp(6, -6, q / 0.6), 0];
          const r = (q - 0.6) / 0.4;
          return [S.sgn * lerp(-6, 6, ease(r)), -Math.sin(Math.PI * r) * 4.2];
        };
        fa = foot(0);
        fb = foot(0.5);
      } else {
        fa = stand(4);
        fb = stand(-3);
      }
      let climbHands: [V, V] | null = null;
      if (S.climb) {
        // rungs are 8 apart: each foot climbs two rungs per stride, hands and feet on opposite sides
        const c = S.up / 16;
        const fl = Math.floor(c);
        const fr = c - fl;
        const sm = (x: number) => {
          const v = clamp(x, 0, 1);
          return v * v * (3 - 2 * v);
        };
        const hA = 16 * fl + 16 * sm(fr * 2);
        const hB = 8 + 16 * fl + 16 * sm((fr - 0.5) * 2);
        const bump = (x: number) => Math.sin(Math.PI * clamp(x, 0, 1)) * 2.4;
        const blend = clamp(S.up / 3, 0, 1);
        fa = mix(fa, [4, S.up - hA - (fr < 0.5 ? bump(fr * 2) : 0)], blend);
        fb = mix(fb, [4, S.up - hB - (fr >= 0.5 ? bump((fr - 0.5) * 2) : 0)], blend);
        const hFar = 32 + 16 * fl + 16 * sm(fr * 2);
        const hNear = 40 + 16 * fl + 16 * sm((fr - 0.5) * 2);
        climbHands = [[4.6, S.up - hNear], [3.6, S.up - hFar]];
      }
      const toLocal = (w?: V): V | undefined => (w ? [(w[0] - S.wx) * S.f, w[1]] : undefined);
      const swing = (sign: number): V => [shoulder[0] + (S.moving ? -sign * (fa[0] / 6) * 5 : sign * 2), shoulder[1] + 15.5];
      let near = toLocal(S.nW) ?? S.nL ?? swing(1);
      let far = toLocal(S.fW) ?? S.fL ?? swing(-1);
      if (climbHands && !S.nL) near = climbHands[0];
      if (climbHands && !S.fL) far = climbHands[1];

      const y0 = G - S.up;
      const place = `translate(${S.wx} ${y0}) scale(${S.f} 1)`;
      set("back", "transform", place);
      set("front", "transform", place);
      const breathe = 1 + Math.sin(S.time * 2.3) * 0.012;
      set("torso", "transform", `translate(0 ${hipY}) rotate(${lean}) scale(1 ${breathe.toFixed(3)})`);
      const idle = S.moving ? Math.sin(S.ph * 2) * 1.4 : Math.sin(S.time * 1.3) * 1.3;
      set("head", "transform", `rotate(${(S.head + idle).toFixed(2)} 1 -16.5)`);
      const blink = S.time % 3.6 < 0.13 ? 0.1 : 1;
      set("eye", "transform", `translate(4 -21.8) scale(1 ${blink})`);
      set("mouth", "d", S.sad > 0.5 ? "M-0.600 -16.300q2.500 -1.700 5 0" : "M-1 -17.300q2.600 1.500 5.200 0");
      set("brow", "d", S.sad > 0.5 ? "M2.200 -22.400L5.800 -24.300" : "M2.600 -23.300q1.700 -0.700 3.200 0");

      const draw = (name: string, from: V, target: V, pref: V, l1: number, l2: number) => {
        const r = limb(from, target, l1, l2, pref);
        set(name, "d", `M${from[0].toFixed(1)} ${from[1].toFixed(1)}L${r.joint[0].toFixed(1)} ${r.joint[1].toFixed(1)}L${r.end[0].toFixed(1)} ${r.end[1].toFixed(1)}`);
        return { end: r.end, ang: (Math.atan2(r.end[1] - r.joint[1], r.end[0] - r.joint[0]) * 180) / Math.PI };
      };
      const hip: V = [0, hipY];
      draw("legN", hip, [fa[0], fa[1] - 2.8], [1, 0.25], 11.4, 11.4);
      draw("legF", hip, [fb[0], fb[1] - 2.8], [1, 0.25], 11.4, 11.4);
      set("bootN", "transform", `translate(${fa[0]} ${fa[1]})`);
      set("bootF", "transform", `translate(${fb[0]} ${fb[1]})`);

      const armPref: V = S.climb ? [0.2, 1] : [-0.6, 1];
      const handF = draw("armF", shoulder, far, armPref, 9.5, 9.5);
      const handN = draw("armN", shoulder, near, armPref, 9.5, 9.5);
      const hold = (side: "N" | "F", h: { end: V; ang: number }, grip: number) => {
        set(`hand${side}`, "transform", `translate(${h.end[0]} ${h.end[1]})`);
        set(`open${side}`, "display", grip === 0 ? "inline" : "none");
        set(`fist${side}`, "display", grip === 0 ? "none" : "inline");
        set(`open${side}`, "transform", `rotate(${h.ang})`);
        set(`fist${side}`, "transform", `rotate(${grip === 2 ? 90 : 0})`);
      };
      hold("N", handN, S.gN ?? (S.hide || S.drop ? 0 : 1));
      hold("F", handF, S.gF ?? 0);
      set("cloth", "display", S.hide || S.drop ? "none" : "inline");
      set("cloth", "transform", `translate(${handN.end[0]} ${handN.end[1]}) rotate(${S.cloth})`);
      set("lying", "display", S.drop ? "inline" : "none");
      set("lying", "transform", `translate(${S.wx + S.f * 14} ${G})`);

      // where his eye is (for the tears)
      const hr = (S.head * Math.PI) / 180;
      const ex = 4 - 1;
      const ey = -21.8 + 16.5;
      const hx = 1 + ex * Math.cos(hr) - ey * Math.sin(hr);
      const hy = -16.5 + ex * Math.sin(hr) + ey * Math.cos(hr);
      const lx = hx * Math.cos(rad) - hy * Math.sin(rad);
      const ly = hipY + hx * Math.sin(rad) + hy * Math.cos(rad);
      S.eye = [S.wx + S.f * lx, y0 + ly];

      // the ladder rocks when everything breaks
      S.rock *= 0.985;
      set("ladder", "transform", `translate(${S.lx} ${G}) rotate(${(Math.sin(S.time * 16) * 3.2 * S.rock).toFixed(2)})`);
    };

    /** The letters themselves: springs toward straight (or crooked), written into the headline's <text>. */
    const moveLetters = (dt: number) => {
      for (const l of letters) {
        l.v += ((l.mt - l.m) * 90 - l.v * 9) * dt;
        l.m += l.v * dt;
      }
      if (!word) return;
      word.setAttribute("rotate", letters.map((l, i) => (TILT[i] * l.m).toFixed(2)).join(" "));
      word.setAttribute("y", letters.map((l, i) => (88 + SINK[i] * l.m).toFixed(2)).join(" "));
    };
    const reset = () => {
      word?.removeAttribute("rotate");
      word?.setAttribute("y", "88");
    };

    // ---- start ----
    layout();
    document.fonts?.ready.then(layout);
    const resize = new ResizeObserver(layout);
    resize.observe(document.documentElement);

    if (still) {
      letters.forEach((l) => (l.m = l.mt = 0));
      moveLetters(0);
      S.wx = dim.xs + 40;
      S.nL = [9, -49];
      render();
      return () => { resize.disconnect(); reset(); };
    }

    let dir: 1 | -1 = 1;
    S.wx = clamp(dim.xs + 8, 8, dim.W - 16);
    moveLetters(0);
    let phases = round(dir);
    let idx = 0;
    let t = 0;
    let began = false;
    let frame = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      S.time += dt;
      S.moving = false; S.lean = 0; S.crouch = 0; S.cloth = 180; S.head = 0; S.sad = 0; S.hide = false; S.climb = false;
      S.gN = S.gF = undefined;
      S.nL = S.fL = S.nW = S.fW = undefined;
      const phase = phases[idx];
      if (!began) { phase.begin?.(); began = true; }
      t += dt;
      phase.step(Math.min(1, t / phase.d), Math.min(t, phase.d));
      moveLetters(dt);
      render();
      if (t >= phase.d) {
        idx++;
        t = 0;
        began = false;
        if (idx >= phases.length) {
          dir = -1;
          layout();
          phases = round(dir);
          idx = 0;
        }
      }
      frame = requestAnimationFrame(tick);
    };
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    });
    seen.observe(box);
    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
      resize.disconnect();
      reset();
    };
  }, []);

  /** A work glove: an open hand along the forearm, or a fist (fingers wrapped round a handle or a rung). */
  const hand = (side: "N" | "F", glove: string) => (
    <>
      <g ref={reg(`open${side}`)}>
        <ellipse cx="1.500" cy="0" rx="2.700" ry="2.200" fill={glove} />
        {[-1.600, -0.550, 0.550, 1.600].map((y, i) => (
          <rect key={i} x="2.600" y={y * 1.15 - 0.55} width={2.700 - Math.abs(y) * 0.3} height="1.100" rx="0.55" fill={glove} transform={`rotate(${y * 7} 2.600 ${y})`} />
        ))}
        <rect x="0.400" y="-3.600" width="2.900" height="1.300" rx="0.65" fill={glove} transform="rotate(-38 0.600 -2.800)" />
        <rect x="-1.600" y="-2.300" width="1.800" height="4.600" rx="0.5" fill="#8f6f2f" opacity="0.55" />
      </g>
      <g ref={reg(`fist${side}`)} display="none">
        <rect x="-2.500" y="-3.700" width="5" height="7.400" rx="1.900" fill={glove} />
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x="-3" y={-3.500 + i * 1.800} width="6" height="1.550" rx="0.78" fill={glove} stroke="#8f6f2f" strokeWidth="0.25" />
        ))}
        <rect x="-1.300" y="-4.600" width="2.600" height="1.500" rx="0.75" fill={glove} stroke="#8f6f2f" strokeWidth="0.25" transform="rotate(22 0 -3.800)" />
      </g>
    </>
  );

  return (
    <div ref={wrap} aria-hidden="true" className="pointer-events-none relative w-fit [--sh:4.25rem] sm:[--sh:6rem] lg:[--sh:7rem]">
      <svg ref={svgRef} data-scene="cleaner" viewBox="0 0 330 84" className="block h-[var(--sh)] w-auto overflow-visible">
        {/* scaffold plank on two posts, with a bucket */}
        <rect ref={reg("post1")} x="10" y="72" width="4" height="12" fill="#6b4a25" />
        <rect ref={reg("post2")} x="316" y="72" width="4" height="12" fill="#6b4a25" />
        <rect ref={reg("plank")} x="0" y={G} width="330" height="4.200" rx="1" fill="#8a5a2b" />
        <rect x="0" y={G} width="330" height="1.200" fill="#fff" opacity="0.18" />
        <g transform={`translate(15 ${G})`}>
          <rect x="-7" y="-7" width="14" height="7" rx="1.200" fill="#d94a3a" />
          <rect x="-7" y="-4.200" width="14" height="1" fill="#000" opacity="0.2" />
          <path d="M-3 -7v-1.800a1.200 1.200 0 0 1 1.200 -1.200h3.600a1.200 1.200 0 0 1 1.200 1.200v1.800" fill="none" stroke="#9aa3ad" strokeWidth="1" />
          <rect x="-1.200" y="-4.800" width="2.400" height="1.800" rx="0.4" fill="#ffd21f" />
        </g>

        {/* the ladder he will climb (rocks when things go wrong) */}
        <g ref={reg("ladder")} transform={`translate(300 ${G})`}>
          <path d="M0 0L-3 -66M9 0L6 -66" stroke="#b98a4e" strokeWidth="2.200" strokeLinecap="round" />
          {[8, 16, 24, 32, 40, 48, 56, 64].map((y) => (
            <path key={y} d={`M${-3 * (y / 66)} ${-y}L${9 - 3 * (y / 66)} ${-y}`} stroke="#d4a468" strokeWidth="1.600" strokeLinecap="round" />
          ))}
          <path d="M-1 0h3M8 0h3" stroke="#3a2a1a" strokeWidth="2.600" strokeLinecap="round" />
        </g>

        {/* the mallet, when he has put it down */}
        <g ref={reg("lying")} display="none">
          <rect x="-8" y="-2" width="14" height="2" rx="0.8" fill="#9a6a35" />
          <rect x="4.500" y="-5.500" width="6" height="5.500" rx="1.100" fill="#9aa3ad" />
          <rect x="4.500" y="-5.500" width="1.800" height="5.500" rx="0.8" fill="#6c747d" />
        </g>

        {/* back half: far arm, legs, body, head */}
        <g ref={reg("back")}>
          <ellipse cx="0" cy="0.600" rx="11" ry="1.600" fill="#000" opacity="0.25" />
          <path ref={reg("armF")} fill="none" stroke="#cf6a12" strokeWidth="4.400" strokeLinecap="round" strokeLinejoin="round" />
          <g ref={reg("handF")}>{hand("F", "#b08a45")}</g>
          <path ref={reg("legF")} fill="none" stroke="#26325e" strokeWidth="5.200" strokeLinecap="round" strokeLinejoin="round" />
          <g ref={reg("bootF")}>
            <path d="M-2.500 -3.600h4.500v2.600h4.300a1.800 1.800 0 0 1 0 3.600h-8.800z" fill="#3a2a1a" />
          </g>
          <path ref={reg("legN")} fill="none" stroke="#33417d" strokeWidth="5.400" strokeLinecap="round" strokeLinejoin="round" />
          <g ref={reg("bootN")}>
            <path d="M-2.500 -3.600h4.500v2.600h4.300a1.800 1.800 0 0 1 0 3.600h-8.800z" fill="#4a3522" />
            <rect x="-2.500" y="-3.600" width="4.500" height="1" fill="#2a1d10" opacity="0.5" />
          </g>
          <g ref={reg("torso")}>
            <rect x="-5.500" y="-15" width="11" height="17.500" rx="4.500" fill="#ff8a1f" />
            <rect x="0.800" y="-15" width="4.700" height="17.500" rx="2.300" fill="#b85a0c" opacity="0.28" />
            <rect x="-5.500" y="-9.800" width="11" height="2" fill="#fff2a8" />
            <rect x="-5.500" y="-6.200" width="11" height="1.100" fill="#fff2a8" opacity="0.8" />
            <path d="M-2.600 -15.200l2.800 3.600l2.800 -3.600" fill="none" stroke="#c9650f" strokeWidth="0.9" strokeLinejoin="round" />
            <rect x="-5.500" y="-3" width="11" height="2.800" fill="#4a3018" />
            <rect x="-0.900" y="-3" width="1.800" height="2.800" fill="#c9a35b" />
            <rect x="2.600" y="-3.600" width="2.600" height="4.600" rx="0.7" fill="#7b838d" />
            <rect x="-4.800" y="-3.400" width="1.800" height="5" rx="0.6" fill="#9a6a35" />
            <g ref={reg("head")}>
              <rect x="-1.800" y="-17.200" width="3.600" height="3.200" rx="1.200" fill="#d29566" />
              <ellipse cx="1.200" cy="-21.500" rx="5.700" ry="6.100" fill={SKIN} />
              <ellipse cx="-3.300" cy="-21" rx="1.100" ry="1.600" fill="#c98f60" />
              <path d="M5.200 -21.800l1.900 2.600l-1.900 0.5z" fill="#d29566" />
              <path ref={reg("brow")} d="M2.600 -23.300q1.700 -0.700 3.200 0" fill="none" stroke="#3a2518" strokeWidth="0.8" strokeLinecap="round" />
              <circle ref={reg("eye")} r="0.85" fill="#1d1d1d" />
              <path ref={reg("mouth")} d="M-1 -17.300q2.600 1.500 5.200 0" fill="none" stroke="#8a4b2a" strokeWidth="0.7" strokeLinecap="round" />
              <path d="M-5.600 -23.400a6.800 6.800 0 0 1 13.600 0z" fill="#ffd21f" />
              <path d="M-1.100 -29.800v6.400M1.800 -29.900v6.500" stroke="#e0a800" strokeWidth="0.8" />
              <rect x="-6.200" y="-23.800" width="15.500" height="2.300" rx="1.150" fill="#f2b800" />
            </g>
          </g>
        </g>

        {/* front half: near arm, the mallet, then the glove over it */}
        <g ref={reg("front")}>
          <path ref={reg("armN")} fill="none" stroke="#ff8a1f" strokeWidth="4.600" strokeLinecap="round" strokeLinejoin="round" />
          <g ref={reg("cloth")}>
            <rect x="-0.900" y="-11" width="1.800" height="11" rx="0.8" fill="#9a6a35" />
            <rect x="-4.600" y="-16.500" width="9.200" height="6" rx="1.200" fill="#9aa3ad" />
            <rect x="-4.600" y="-16.500" width="2.400" height="6" rx="1" fill="#6c747d" />
          </g>
          <g ref={reg("handN")}>{hand("N", "#c9a35b")}</g>
        </g>
      </svg>
    </div>
  );
}
