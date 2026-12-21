"use client";

import { motion } from "framer-motion";
import type { PointerEvent } from "react";
import { LayerStack } from "./LayerStack";
import { Reveal } from "./Reveal";
import { PROFILE } from "@/lib/data";

const FACTS = [
  ["Focus", "Full-stack development"],
  ["Core stack", "Go · Node.js · Python · React · Bash"],
  ["Based in", PROFILE.location],
  ["Status", "Open to work"],
];

/** Tells the tile where the pointer is, so its glow can follow it. */
function spotlight(e: PointerEvent<HTMLDivElement>) {
  const box = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - box.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - box.top}px`);
}

export function About() {
  return (
    <section data-guide="layers" id="about" className="py-10 md:py-14 px-4 sm:px-6 md:px-8 border-b border-line">
      <div className="mx-auto max-w-content">
        <Reveal>
          <p className="eyebrow mb-4">01 / About</p>
        </Reveal>

        <div className="grid md:grid-cols-[1.2fr_1fr] gap-8 md:gap-12 lg:gap-16 items-center md:pr-4 lg:pr-8">
          <Reveal delay={0.05}>
            <h2 className="font-display text-3xl sm:text-4xl md:text-5xl uppercase leading-[1.08] mb-5">
              Comfortable at <span className="about-shine">every layer</span> of the stack.
            </h2>
            <p className="text-muted text-sm sm:text-base md:text-lg max-w-2xl mb-4 leading-relaxed">
              I&apos;m a full-stack developer who likes building things end to
              end — from a React interface down to a Go, Node.js or Python
              service and the Linux box it runs on. I spend as much time in a terminal as I do
              in an editor, and I like tools that stay out of the way so the
              work can move fast.
            </p>
            <p className="text-muted text-sm sm:text-base md:text-lg max-w-2xl leading-relaxed">
              I care about clean APIs, predictable systems, and code that&apos;s
              easy for the next person — often future me — to read at 2am
              during an incident.
            </p>

            <dl className="mt-6 grid grid-cols-2 gap-3">
              {FACTS.map(([label, value], i) => (
                <motion.div
                  key={label}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  whileHover={{ y: -4 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.08 }}
                  onPointerMove={spotlight}
                  className="fact-tile rounded-xl border border-line bg-surface p-3.5 sm:p-4 transition-colors hover:border-accent"
                >
                  <dt className="eyebrow mb-1.5">{label}</dt>
                  <dd className="font-mono text-xs sm:text-sm font-medium text-ink">
                    {label === "Status" && (
                      <span className="gear-dot mr-2 inline-block h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
                    )}
                    {value}
                  </dd>
                </motion.div>
              ))}
            </dl>
          </Reveal>

          <Reveal delay={0.15}>
            <LayerStack />
          </Reveal>
        </div>
      </div>
    </section>
  );
}
