"use client";

/** Starts and pauses the guide's tour. It talks to RopeMan through window events. */
import { useEffect, useState } from "react";

export function TourButton() {
  const [on, setOn] = useState(false);

  useEffect(() => {
    const show = (e: Event) => setOn((e as CustomEvent<boolean>).detail);
    window.addEventListener("tour:state", show);
    // the tour may have started before this was listening
    window.dispatchEvent(new Event("tour:ask"));
    return () => window.removeEventListener("tour:state", show);
  }, []);

  return (
    <span data-tour className="flex">
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event("tour:toggle"))}
        aria-label={on ? "Pause the tour" : "Start the auto tour"}
        className="flex h-8 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-accent px-3 font-mono text-[0.65rem] font-bold uppercase tracking-widest text-bg hover:opacity-90"
      >
        <span aria-hidden="true">{on ? "❚❚" : "▶"}</span>
        <span className="hidden lg:inline">{on ? "Pause" : "Auto tour"}</span>
      </button>
    </span>
  );
}
