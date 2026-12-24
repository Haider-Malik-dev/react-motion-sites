import type { MouseEvent, ReactNode } from "react";
import { useEffect } from "react";
import { REDUCED_MOTION } from "./useMedia";

export const less = () => window.matchMedia(REDUCED_MOTION).matches;

/** Scrolls to a section and moves focus there, so the keyboard carries on from the same place. */
export function goTo(id: string) {
  const section = document.getElementById(id);
  if (!section) return;
  section.scrollIntoView({ behavior: less() ? "auto" : "smooth" });
  section.querySelector<HTMLElement>("h1, h2")?.focus({ preventScroll: true });
}

export function Jump({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  const go = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    window.history.pushState(null, "", `${window.location.search}#${to}`);
    goTo(to);
  };
  return (
    <a href={`#${to}`} className={className} onClick={go}>
      {children}
    </a>
  );
}

/** The browser looks for the part after # before React has drawn it, so follow the link again from here. */
export function useFirstJump() {
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);
}
