"use client";

/**
 * A man on a rope at the right edge: how far down he hangs is how far you've scrolled.
 * Stop scrolling and the same man jumps off, walks to his spot, acts out that section
 * and explains it. Scroll again and he jumps back up to his rope.
 * There is only this one man: at the tech crates it is he who does the pushing.
 * The auto tour scrolls from section to section for the visitor, until they take over,
 * and takes them back to the top when it is done.
 */
import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { Rope } from "./Rope";
import { DURATION, RealMan, type Action, type Doing, type Move } from "./RealMan";
import { EDUCATION, PROFILE, PROJECTS, SKILLS } from "@/lib/data";

/** What he says in each section, keyed by the section's data-guide action. */
const TALK: Partial<Record<Action, string>> = {
  wave: `Hi! I'm ${PROFILE.name.split(" ")[0]}, a full-stack developer in Bangalore. Scroll down and I'll show you around.`,
  layers: "About me: I like building from end to end. I make the React screen, the Go service behind it, and run it all on Linux.",
  graduate: `My study: I'm doing a ${EDUCATION[0].degree} at ${EDUCATION[0].place}.`,
  code: `I built three things. ${PROJECTS[0].title} shows where the money goes. ${PROJECTS[1].title} lets people talk without accounts. ${PROJECTS[2].title} makes and reads barcodes.`,
  juggle: `The tools I work with: ${SKILLS.join(", ")}.`,
  count: `In numbers: ${PROJECTS.length} featured projects and 7 core tools and languages.`,
  mail: `I'm open to work. Write to me at ${PROFILE.email}, or find me on GitHub and LinkedIn. Thank you for visiting!`,
};

const TITLE: Partial<Record<Action, string>> = {
  wave: "Hello", layers: "About me", graduate: "Education", code: "Projects", juggle: "Skills", count: "Numbers", mail: "Contact",
};

/** A place he stops: a section to explain, or the crates to push. */
type Stop = Action | "push";

/** How long the tour stays at each stop. */
const SHOW_SECONDS = 3;

/** One thing to do with a prop in some sections, done once. No flips. */
const ONCE: Partial<Record<Action, Move>> = { graduate: "toss", code: "launch", mail: "send" };

/** Screen positions for the man's 200-unit drawing, at this window size. */
function places() {
  const phone = window.innerWidth < 640;
  const k = phone ? 0.75 : 1; // pixels per unit
  const rope = window.innerWidth - (window.innerWidth < 768 ? 18 : 32);
  const column = (window.innerWidth - Math.min(window.innerWidth, 768)) / 2;
  return {
    k,
    rope,
    // his spot beside the words: left edge and top of the drawing
    spot: { x: column + 12 + (phone ? 48 : 64) - 100 * k, y: window.innerHeight - 22 - 190 * k },
  };
}

const stops = () => Array.from(document.querySelectorAll<HTMLElement>("[data-guide]"));

/** Where to scroll to: centres a section, or lines up its top under the header when it is tall. */
function scrollTarget(section: HTMLElement) {
  const box = section.getBoundingClientRect();
  const spare = Math.max(64, (window.innerHeight - box.height) / 2);
  const end = document.documentElement.scrollHeight - window.innerHeight;
  return Math.max(0, Math.min(end, window.scrollY + box.top - spare));
}

export function RopeMan() {
  const { scrollYProgress, scrollY } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 90, damping: 20, restDelta: 0.001 });
  const reduce = !!useReducedMotion();
  const [doing, setDoing] = useState<Doing>("climb");
  const [climbing, setClimbing] = useState(false);
  const [guide, setGuide] = useState<Stop | null>(null);
  const [move, setMove] = useState<Move | null>(null);
  const [quiet, setQuiet] = useState(false);
  const [tour, setTour] = useState(false);
  const [size, setSize] = useState(200);

  // the man: where his drawing is on screen, and which way he faces
  const x = useMotionValue(-400);
  const y = useMotionValue(0);
  const face = useMotionValue(1);
  const rope = useMotionValue(0);
  const sway = useMotionValue(0); // how far the swinging rope carries him
  const drawnX = useTransform([x, sway], ([at, off]: number[]) => at + off);
  const hurry = useRef(false); // the visitor is waiting to scroll
  const pending = useRef<(() => void)[]>([]);
  const onRope = useRef(true);
  const returning = useRef<Promise<void> | null>(null); // the trip back, while he is on it
  const asked = useRef(0); // only the latest pause in scrolling sends him down
  const run = useRef(0); // a newer trip cancels the one before it
  const wait = useRef<ReturnType<typeof setTimeout>>();
  const playing = useRef<ReturnType<typeof animate>[]>([]);
  const entered = useRef(false); // he waits above the screen until his first ride down
  const pushing = useRef(false);
  const scrolling = useRef<ReturnType<typeof animate>>();
  const touring = useRef(false);

  /** Where he hangs for this scroll position, and how much rope that takes. */
  const hung = useCallback(() => {
    const at = places();
    const length = progress.get() * (window.innerHeight - 250) + 60;
    return { x: at.rope - 100 * at.k, y: length - 40 * at.k, rope: length + 150 * at.k };
  }, [progress]);

  const hang = useCallback(() => {
    const to = hung();
    rope.set(to.rope); // past his feet
    return to;
  }, [hung, rope]);

  /** Runs one leg of a journey, then resolves. */
  const travel = useCallback((seconds: number, step: (u: number) => void) => {
    return new Promise<void>((done) => {
      pending.current.push(done);
      const controls = animate(0, 1, { duration: seconds, ease: "linear", onUpdate: step, onComplete: () => done() });
      playing.current.push(controls);
    });
  }, []);

  const stopTravel = useCallback(() => {
    run.current += 1;
    playing.current.forEach((c) => c.stop());
    playing.current = [];
    pending.current.splice(0).forEach((done) => done());
    returning.current = null;
    // interrupted while pushing: the crates roll back by themselves
    if (pushing.current) {
      pushing.current = false;
      window.dispatchEvent(new Event("strip:home"));
    }
  }, []);

  /** Walk (or run) back under the rope, take hold as it reaches down, and climb. */
  const climbBack = useCallback((): Promise<void> => {
    setGuide(null);
    // scrolling asks again and again; he is already on his way
    if (returning.current) return returning.current;
    if (onRope.current) return Promise.resolve();
    stopTravel();
    const trip = run.current;
    const back = async () => {
      const { k } = places();
      const from = { x: x.get(), y: y.get() };
      const foot = hung().x;
      const far = foot - from.x;
      if (!reduce && Math.abs(far) > 6) {
        const running = Math.abs(far) > 450;
        face.set(far > 0 ? 1 : -1);
        setDoing(running ? "run" : "walk");
        const pace = hurry.current
          ? Math.min(0.6, Math.abs(far) / (1400 * k))
          : Math.max(0.35, Math.abs(far) / ((running ? 340 : 150) * k));
        if (hurry.current) setDoing("run");
        await travel(pace, (u) => x.set(from.x + far * u));
        if (trip !== run.current) return;
      }
      face.set(1);
      setDoing("climb");
      if (!reduce) {
        // the rope comes down to his hands
        const short = rope.get();
        const long = y.get() + 190 * k;
        await travel(hurry.current ? 0.12 : 0.45, (u) => rope.set(short + (long - short) * u));
        if (trip !== run.current) return;
        // and up he goes, hand over hand
        setClimbing(true);
        const floor = y.get();
        const height = Math.abs(floor - hung().y);
        const climbTime = Math.max(0.6, Math.min(2.6, height / (230 * k)));
        await travel(hurry.current ? Math.min(0.4, climbTime) : climbTime, (u) => {
          const to = hung(); // the page may still be moving
          const e = u * u * (3 - 2 * u);
          const now = floor + (to.y - floor) * e;
          y.set(now);
          rope.set(Math.max(to.rope, now + 190 * k));
        });
        if (trip !== run.current) return;
        setClimbing(false);
      }
      returning.current = null;
      onRope.current = true;
      const to = hang();
      x.set(to.x);
      y.set(to.y);
    };
    const going = back();
    // if he was already there, back() has finished and there is no trip to remember
    if (!onRope.current) returning.current = going;
    return going;
  }, [face, hang, hung, reduce, rope, stopTravel, travel, x, y]);

  /** Slide down the rope, let go, land, walk over, then explain (or push the crates). */
  const comeDown = useCallback(async (stop: Stop) => {
    stopTravel();
    const trip = run.current;
    const at = places();
    const { k } = at;

    const row = stop === "push" ? document.getElementById("push-row") : null;
    if (stop === "push" && (!row || reduce)) return;
    let spot = at.spot;
    if (row) {
      const box = row.getBoundingClientRect();
      // behind the crates, hands on the last one, feet on their floor
      spot = { x: box.right - 40 * k, y: box.bottom - 190 * k };
    }

    onRope.current = false;
    if (!reduce) {
      if (!entered.current) {
        entered.current = true;
        x.set(at.rope - 100 * k);
        y.set(-200 * k);
      }
      // down the rope, hand over hand, taking his time
      const top = { x: x.get(), y: y.get() };
      const low = Math.max(top.y, spot.y - 34 * k); // almost to the ground
      face.set(1);
      setDoing("climb");
      setClimbing(true);
      await travel(Math.max(0.9, Math.min(2.6, (low - top.y) / (150 * k))), (u) => {
        const now = top.y + (low - top.y) * u * u * (3 - 2 * u);
        y.set(now);
        rope.set(now + 190 * k);
      });
      if (trip !== run.current) return;
      setClimbing(false);

      // one small hop off the rope
      const from = { x: x.get(), y: y.get() };
      const landing = Math.max(spot.x, from.x - 36 * k);
      const walk = landing - spot.x;
      const rest = progress.get() * (window.innerHeight - 250) + 60 + 150 * k;
      const hung = rope.get();
      face.set(-1); // turn to the left, where he is going
      setDoing("fall");
      await travel(0.42, (u) => {
        x.set(from.x + (landing - from.x) * u);
        y.set(from.y - 16 * k * 4 * u * (1 - u) + (spot.y - from.y) * u * u);
        rope.set(hung + (rest - hung) * u); // the rope draws back up
      });
      if (trip !== run.current) return;
      setDoing("land");
      await travel(0.2, () => {});
      if (trip !== run.current) return;
      // and walks the rest of the way
      setDoing("walk");
      face.set(walk < 0 ? 1 : -1);
      await travel(Math.max(0.4, Math.abs(walk) / (190 * k)), (u) => x.set(landing - walk * u));
      if (trip !== run.current) return;
    }
    x.set(spot.x);
    y.set(spot.y);

    if (row) {
      face.set(-1);
      setDoing("push");
      pushing.current = true;
      const start = new DOMMatrix(getComputedStyle(row).transform).m41;
      const far = spot.x + 40 * k; // until the last crate has left the screen
      row.style.transition = "none";
      const wheels = Array.from(row.querySelectorAll<HTMLElement>("[data-wheel]"));
      wheels.forEach((w) => (w.style.transition = "none"));
      await travel(far / (159 * k), (u) => {
        x.set(spot.x - far * u);
        row.style.transform = `translateX(${start - far * u}px)`;
        wheels.forEach((w) => (w.style.transform = `rotate(${((start - far * u) / (6 * k * 2 * Math.PI)) * 360}deg)`));
      });
      if (trip !== run.current) return;
      pushing.current = false;
      window.dispatchEvent(new Event("strip:reload"));
      climbBack(); // job done, back up to his rope
      setGuide("push");
      return;
    }
    face.set(1);
    setDoing(stop as Action);
    setGuide(stop);
  }, [climbBack, face, progress, reduce, rope, stopTravel, travel, x, y]);

  // the page moved: back to the rope, and once it is still for a moment, down again
  const rest = useCallback(() => {
    clearTimeout(wait.current);
    climbBack();
    const mine = ++asked.current;
    wait.current = setTimeout(async () => {
      if (!returning.current) setClimbing(false);
      if (quiet) return;
      await climbBack();
      if (mine !== asked.current) return; // the page moved again meanwhile
      const sections = stops();
      const middle = window.innerHeight * 0.5;
      const centred = (el: HTMLElement, give: number) => {
        const box = el.getBoundingClientRect();
        return Math.abs((box.top + box.bottom) / 2 - middle) < window.innerHeight * give;
      };
      // at the very top he always greets first, however short the opening is
      const section =
        window.scrollY < 80
          ? sections[0]
          : sections.find((el) => el.dataset.guide === "push" && !reduce && centred(el, 0.2)) ??
            sections.find((el) => {
              const box = el.getBoundingClientRect();
              return el.dataset.guide !== "push" && box.top <= middle && box.bottom > middle;
            });
      if (section) comeDown(section.dataset.guide as Stop);
    }, 700);
  }, [quiet, reduce, climbBack, comeDown]);

  // put him on the rope, and keep him there while the rope moves
  const follow = useCallback(() => {
    if (!onRope.current) return;
    const to = hang();
    x.set(to.x);
    y.set(entered.current ? to.y : -200 * places().k);
  }, [hang, x, y]);
  useMotionValueEvent(progress, "change", follow);

  useEffect(() => {
    const fit = () => {
      setSize(200 * places().k);
      follow();
      rest();
    };
    fit();
    window.addEventListener("resize", fit);
    return () => {
      window.removeEventListener("resize", fit);
      clearTimeout(wait.current);
    };
  }, [follow, rest]);

  useMotionValueEvent(scrollY, "change", () => {
    if (scrollY.get() > 2) entered.current = true;
    setClimbing(true);
    rest();
  });

  // the tour starts by itself, except for visitors who ask for less motion
  useEffect(() => {
    setTour(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  // any scroll, tap or key from the visitor hands control back to them
  useEffect(() => {
    if (!tour) return;
    const takeOver = (e: Event) => {
      // only his own buttons are not "taking over"; a swipe on his words is
      if (e.target instanceof Element && e.target.closest("[data-tour] button")) return;
      scrolling.current?.stop();
      setTour(false);
    };
    const inputs = ["wheel", "touchstart", "pointerdown", "keydown"];
    inputs.forEach((type) => window.addEventListener(type, takeOver, { passive: true }));
    return () => inputs.forEach((type) => window.removeEventListener(type, takeOver));
  }, [tour]);

  /** A slow, even scroll, so he rides the rope down with the page. */
  const glide = useCallback((top: number, done?: () => void, quick = false) => {
    scrolling.current?.stop();
    const distance = Math.abs(top - window.scrollY);
    scrolling.current = animate(window.scrollY, top, {
      duration: quick ? Math.min(0.7, 0.25 + distance / 1500) : Math.max(1.4, Math.min(4, distance / 420)),
      ease: "easeInOut",
      onUpdate: (v) => window.scrollTo({ top: v, behavior: "instant" }),
      onComplete: done,
    });
  }, []);

  /** Takes the visitor to a stop: first back on the rope, then down with the page. */
  const goTo = useCallback(async (section: HTMLElement) => {
    // already on screen: no scroll will happen to send him there, so send him
    const box = section.getBoundingClientRect();
    const inView = box.top >= 0 && box.bottom <= window.innerHeight;
    const mine = ++asked.current;
    clearTimeout(wait.current);
    await climbBack();
    if (mine !== asked.current || !touring.current) return;
    if (section.dataset.guide === "push" && inView) comeDown("push");
    else glide(scrollTarget(section));
  }, [climbBack, comeDown, glide]);

  // Scrolling while he is off the rope: the page waits while he runs back and takes
  // hold, then moves by as much as the visitor asked for.
  useEffect(() => {
    if (reduce) return;
    let owed = 0;
    let waiting = false;
    let finger = 0;
    const hold = async (dy: number, e: Event) => {
      if (!e.cancelable) return;
      if (waiting) {
        e.preventDefault();
        owed += dy;
        return;
      }
      if (onRope.current) {
        scrolling.current?.stop();
        return;
      }
      const end = document.documentElement.scrollHeight - window.innerHeight;
      if (!dy || (dy > 0 && window.scrollY >= end - 1) || (dy < 0 && window.scrollY <= 0)) return;
      e.preventDefault();
      waiting = true;
      owed = dy;
      scrolling.current?.stop();
      clearTimeout(wait.current);
      asked.current += 1;
      hurry.current = true;
      if (returning.current) stopTravel(); // start the trip again, faster
      await climbBack();
      hurry.current = false;
      waiting = false;
      glide(Math.max(0, Math.min(end, window.scrollY + owed)), undefined, true);
    };
    const wheel = (e: WheelEvent) => hold(e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY, e);
    const touchStart = (e: TouchEvent) => (finger = e.touches[0].clientY);
    const touchMove = (e: TouchEvent) => {
      const dy = finger - e.touches[0].clientY;
      finger = e.touches[0].clientY;
      hold(dy, e);
    };
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest("input, textarea, button, a")) return;
      const page = window.innerHeight * 0.85;
      const by: Record<string, number> = { ArrowDown: 60, ArrowUp: -60, PageDown: page, PageUp: -page, " ": e.shiftKey ? -page : page };
      if (by[e.key]) hold(by[e.key], e);
    };
    window.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("touchstart", touchStart, { passive: true });
    window.addEventListener("touchmove", touchMove, { passive: false });
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("touchstart", touchStart);
      window.removeEventListener("touchmove", touchMove);
      window.removeEventListener("keydown", key);
    };
  }, [reduce, climbBack, glide, stopTravel]);

  // after a moment he does this section's one move, then carries on explaining
  const at = guide;
  touring.current = tour;
  useEffect(() => {
    setMove(null);
    const next = at && at !== "push" && ONCE[at];
    if (!next || reduce) return;
    const start = setTimeout(() => setMove(next), 500);
    const end = setTimeout(() => setMove(null), 500 + DURATION[next] * 1000);
    return () => {
      clearTimeout(start);
      clearTimeout(end);
    };
  }, [at, reduce]);

  // after he has shown it, move on; after the last one, back to the top
  useEffect(() => {
    if (!tour || !at) return;
    const wait = setTimeout(() => {
      const sections = stops();
      const next = sections[sections.findIndex((el) => el.dataset.guide === at) + 1];
      if (next) goTo(next);
      else {
        climbBack().then(() => touring.current && glide(0, () => setTour(false)));
      }
    }, SHOW_SECONDS * 1000);
    return () => clearTimeout(wait);
  }, [tour, at, goTo, glide, climbBack]);

  function toggleTour() {
    if (tour) {
      scrolling.current?.stop();
      return setTour(false);
    }
    setQuiet(false);
    setTour(true);
    if (window.scrollY > 80) glide(0);
    else rest();
  }

  // the button for the tour lives in the header
  const toggle = useRef(toggleTour);
  toggle.current = toggleTour;
  useEffect(() => {
    const press = () => toggle.current();
    const tell = () => window.dispatchEvent(new CustomEvent("tour:state", { detail: touring.current }));
    window.addEventListener("tour:toggle", press);
    window.addEventListener("tour:ask", tell);
    return () => {
      window.removeEventListener("tour:toggle", press);
      window.removeEventListener("tour:ask", tell);
    };
  }, []);
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("tour:state", { detail: tour }));
  }, [tour]);

  return (
    <>
      <Rope length={rope} manX={x} manY={y} sway={sway} still={reduce} />

      <AnimatePresence>
        {guide && guide !== "push" && (
          <motion.aside
            key="guide"
            data-tour
            aria-label="Site guide"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24, transition: { duration: 0.2 } }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none fixed inset-x-0 bottom-0 z-40 bg-gradient-to-t from-bg from-70% to-transparent pt-12"
          >
            <div className="mx-auto flex max-w-3xl items-end gap-3 px-3 pb-4 sm:gap-4">
              {/* his spot: he walks here from the rope */}
              <div className="h-32 w-24 shrink-0 sm:h-40 sm:w-32" />
              {/* what he is saying */}
              <div className="pointer-events-auto relative min-w-0 max-w-md flex-1 rounded-2xl border border-line bg-surface shadow-2xl shadow-black/30">
                <span aria-hidden="true" className="absolute -left-[7px] top-7 h-3 w-3 rotate-45 border-b border-l border-line bg-surface" />
                <div className="px-4 pb-3 pt-3 sm:px-5 sm:pt-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-display text-lg uppercase leading-none text-ink sm:text-2xl">
                      {TITLE[guide]}
                      <span className="text-accent">.</span>
                    </p>
                    <button
                      type="button"
                      aria-label="Close the guide"
                      onClick={() => {
                        setTour(false);
                        setQuiet(true);
                      }}
                      className="-mr-2 -mt-1.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-line hover:text-ink"
                    >
                      ✕
                    </button>
                  </div>
                  <p role="status" className="mt-2 text-xs leading-relaxed text-muted [overflow-wrap:anywhere] sm:text-sm">
                    {TALK[guide]}
                  </p>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    {/* one dot a stop; the current one is long */}
                    <div aria-hidden="true" className="flex items-center gap-1 sm:gap-1.5">
                      {Object.keys(TITLE).map((key) => (
                        <span key={key} className={`h-1.5 rounded-full transition-all ${key === guide ? "w-4 bg-accent sm:w-5" : "w-1.5 bg-line"}`} />
                      ))}
                    </div>
                  </div>
                </div>
                {/* fills up while the tour waits here */}
                <div aria-hidden="true" className="mx-4 mb-2 h-0.5 overflow-hidden rounded-full bg-line">
                  {tour && (
                    <motion.div
                      key={guide}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: SHOW_SECONDS, ease: "linear" }}
                      className="h-full origin-left bg-accent"
                    />
                  )}
                </div>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* one man all the way through, drawn above everything he passes */}
      <motion.div aria-hidden="true" style={{ x: drawnX, y, width: size, height: size }} className="pointer-events-none fixed left-0 top-0 z-40">
        <motion.div style={{ scaleX: face }} className="h-full w-full">
          <RealMan doing={doing} move={move} climbing={climbing} still={reduce} className="h-full w-full" />
        </motion.div>
      </motion.div>

    </>
  );
}
