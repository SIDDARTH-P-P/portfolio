"use client";

import { motion, useInView, useReducedMotion } from "framer-motion";
import { useRef } from "react";
import { PROFILE } from "@/lib/data";

/** An envelope that opens to show the address, with paper planes leaving it. */
export function MailArt() {
  const ref = useRef<HTMLAnchorElement>(null);
  const seen = useInView(ref, { amount: 0.4 });
  const still = useReducedMotion();
  const open = seen || !!still;

  return (
    <a ref={ref} href={`mailto:${PROFILE.email}`} aria-label={`Send an email to ${PROFILE.email}`} className="group mx-auto block w-full max-w-[400px]">
      <svg viewBox="0 0 360 280" className="block h-auto w-full overflow-visible" aria-hidden="true">
        {!still && (
          <>
            <path id="flight" d="M180 130C250 40 350 50 320 110S200 90 240 30S340 0 370 10" fill="none" stroke="var(--accent)" strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="4 7" />
            <g>
              <path d="M14 0L-12 -10L-6 0L-12 10Z" fill="var(--accent-2)" />
              <animateMotion dur="4.5s" repeatCount="indefinite" rotate="auto">
                <mpath href="#flight" />
              </animateMotion>
            </g>
          </>
        )}

        {/* back and open flap */}
        <rect x="40" y="120" width="280" height="150" rx="14" fill="var(--surface)" stroke="var(--muted)" strokeOpacity="0.5" />
        <motion.path
          d="M44 124L180 214L316 124Z"
          fill="var(--surface)"
          stroke="var(--muted)"
          strokeOpacity="0.5"
          strokeLinejoin="round"
          style={{ originY: 0 }}
          initial={false}
          animate={{ scaleY: open ? -0.85 : 1 }}
          transition={{ duration: 0.5 }}
        />

        {/* the letter slides up out of it */}
        <motion.g initial={false} animate={{ y: open ? 0 : 90 }} transition={{ delay: 0.35, type: "spring", stiffness: 90, damping: 14 }}>
          <g className="transition-transform duration-300 group-hover:-translate-y-3">
            <rect x="62" y="80" width="236" height="150" rx="10" fill="#f6f4ec" />
            <text x="180" y="117" textAnchor="middle" className="font-display uppercase" fontSize="24" fill="#10130f">Say hello!</text>
            <text x="180" y="142" textAnchor="middle" className="font-mono" fontSize="12" fontWeight="600" fill="#3f6b14">{PROFILE.email}</text>
            <path d="M100 162h160M100 176h120" stroke="#10130f" strokeOpacity="0.15" strokeWidth="5" strokeLinecap="round" />
          </g>
        </motion.g>

        {/* front pocket */}
        <path d="M40 134L180 224L320 134V256a14 14 0 0 1-14 14H54a14 14 0 0 1-14-14Z" fill="var(--accent)" />
        <path d="M44 266L150 204M316 266L210 204" stroke="#000" strokeOpacity="0.22" strokeWidth="1.5" fill="none" />
        <text x="180" y="252" textAnchor="middle" className="font-mono uppercase" fontSize="11" letterSpacing="2" fill="var(--bg)">Tap to write</text>
      </svg>
    </a>
  );
}
