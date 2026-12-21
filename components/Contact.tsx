"use client";

import { useState } from "react";
import { MailArt } from "./MailArt";
import { Marquee } from "./Marquee";
import { Reveal } from "./Reveal";
import { PROFILE } from "@/lib/data";

const EMAIL = PROFILE.email;
const GITHUB = PROFILE.github;
const LINKEDIN = PROFILE.linkedin;

const newTab = { target: "_blank", rel: "noopener noreferrer" };
const LINKS = [
  { label: "GitHub", href: GITHUB, mark: "↗", extra: newTab },
  { label: "LinkedIn", href: LINKEDIN, mark: "↗", extra: newTab },
  { label: "Resume", href: "/resume.pdf", mark: "↓", extra: { download: true } },
];

export function Contact() {
  const [copied, setCopied] = useState(false);

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(EMAIL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard fallback
    }
  }

  return (
    <section data-guide="mail" id="contact" className="border-b border-line">
      {/* Infinite scrolling marquee banner */}
      <div className="overflow-hidden py-4">
        <div className="-mx-4 -rotate-1 bg-accent py-2.5">
          <Marquee className="font-display text-2xl sm:text-3xl md:text-4xl uppercase text-bg">
            {["Let's talk", "Let's collaborate", "Say hello", "Build something together"].map((text) => (
              <span key={text} className="flex items-center gap-4 sm:gap-6 pr-6">
                {text} <span className="opacity-50">✦</span>
              </span>
            ))}
          </Marquee>
        </div>
      </div>

      <div className="mx-auto max-w-content px-4 sm:px-6 md:px-8 py-8 md:py-12">
        <div className="grid md:grid-cols-[1.25fr_1fr] gap-10 md:gap-12 items-center md:pr-4 lg:pr-8">
          <Reveal>
            <p className="eyebrow mb-4">05 / Contact</p>
            <h2 className="font-display text-3xl sm:text-4xl md:text-5xl uppercase leading-[1.08] mb-4">
              Got a role, a project, or just want to <span className="about-shine">say hi?</span>
            </h2>
            <p className="text-muted text-sm sm:text-base md:text-lg max-w-xl mb-5 leading-relaxed">
              I&apos;m currently open to full-time engineering positions and select freelance projects. Feel free to reach out anytime!
            </p>
            <p className="mb-6 flex items-center gap-3 font-mono text-xs uppercase tracking-widest text-accent">
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-accent" />
              </span>
              Available for new roles &amp; opportunities
            </p>

            <div className="flex flex-wrap gap-3 mb-4">
              <a
                href={`mailto:${EMAIL}`}
                className="group font-mono text-xs uppercase tracking-widest bg-accent text-bg font-bold px-5 py-3 rounded-xl hover:-translate-y-0.5 transition-transform flex items-center gap-2"
              >
                Send Email <span className="group-hover:translate-x-1 transition-transform">→</span>
              </a>
              <button
                type="button"
                onClick={copyEmail}
                className="font-mono text-xs uppercase tracking-widest border border-line bg-surface rounded-xl px-5 py-3 hover:border-accent hover:text-accent hover:-translate-y-0.5 transition-all"
              >
                {copied ? "Copied ✓" : "Copy Email"}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 max-w-md">
              {LINKS.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  {...link.extra}
                  className="group flex flex-col items-center gap-1.5 rounded-xl border border-line bg-surface py-3 font-mono text-[11px] uppercase tracking-widest text-muted hover:border-accent hover:text-ink hover:-translate-y-1 transition-all"
                >
                  <span className="text-lg text-accent transition-transform group-hover:scale-125" aria-hidden="true">{link.mark}</span>
                  {link.label}
                </a>
              ))}
            </div>
          </Reveal>

          <Reveal delay={0.12}>
            <MailArt />
          </Reveal>
        </div>
      </div>
    </section>
  );
}
