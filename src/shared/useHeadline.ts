import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import type { RefObject } from "react";
import { less } from "./Jump";

gsap.registerPlugin(useGSAP, SplitText);

/** The headline rises line by line, then the text under it appears. */
export function useHeadline(page: RefObject<HTMLElement | null>) {
  useGSAP(
    () => {
      if (less()) return;
      let gone = false;
      const title = page.current!.querySelector("h1")!;
      const rest = page.current!.querySelectorAll("#start .text > :not(h1)");
      gsap.set([title, rest], { autoAlpha: 0 });
      void document.fonts.ready.then(() => {
        if (gone) return;
        SplitText.create(title, {
          type: "lines",
          mask: "lines",
          linesClass: "line",
          autoSplit: true,
          onSplit: (split) => {
            gsap.set(title, { autoAlpha: 1 });
            return gsap.from(split.lines, { yPercent: 110, duration: 1.25, stagger: 0.12, ease: "power4.out", delay: 0.15 });
          },
        });
        gsap.to(rest, { autoAlpha: 1, duration: 0.9, delay: 0.95, stagger: 0.12, ease: "power1.out" });
      });
      return () => {
        gone = true;
      };
    },
    { scope: page },
  );
}
