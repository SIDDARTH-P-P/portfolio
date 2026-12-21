"use client";

import { motion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { Crew } from "./Crew";
import { GearHeadline } from "./GearHeadline";


export function Hero() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });

  const lineOneX = useTransform(scrollYProgress, [0, 1], ["0%", "-16%"]);
  const lineTwoX = useTransform(scrollYProgress, [0, 1], ["0%", "16%"]);
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, 0]);
  const subY = useTransform(scrollYProgress, [0, 1], ["0%", "40%"]);

  return (
    <section data-guide="wave"
      ref={ref}
      id="top"
      className="relative flex flex-col justify-center overflow-hidden pt-16 sm:pt-24"
    >
      <motion.div style={{ opacity: fade }} className="px-4 sm:px-8">
        <div className="mx-auto max-w-content">
          {/* Main headline, with its gears */}
          <GearHeadline lineOneX={lineOneX} lineTwoX={lineTwoX} />

          <motion.p
            style={{ y: subY }}
            className="mt-4 sm:mt-8 max-w-xl text-muted text-xs sm:text-base md:text-lg leading-relaxed"
          >
            I build things end to end — a React interface, the Go, Node.js or
            Python service behind it, and the Linux box it all runs on. Currently open to full-stack
            and backend-leaning roles.
          </motion.p>
        </div>
      </motion.div>

      {/* The sentence above, acted out */}
      <div className="mt-6 sm:mt-8 border-y border-line">
        <Crew />
      </div>

    </section>
  );
}
