import { type ReactNode, useRef } from "react";
import { ConceptNote } from "./ConceptNote";

type Props = { brand: string; slug: string; thing?: string; children: ReactNode };

/** A button that opens the notes, for the sites that fill the screen and have no footer to put them in. */
export function About({ brand, slug, thing, children }: Props) {
  const box = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="about-open" onClick={() => box.current!.showModal()}>
        About
      </button>
      <dialog
        ref={box}
        className="about"
        aria-labelledby="about-title"
        onClick={(event) => event.target === box.current && box.current!.close()}
      >
        <div>
          <h2 id="about-title">{brand}</h2>
          {children}
          <ConceptNote brand={brand} slug={slug} thing={thing} />
          <form method="dialog">
            <button>Close</button>
          </form>
        </div>
      </dialog>
    </>
  );
}
