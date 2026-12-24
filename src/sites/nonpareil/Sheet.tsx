import { useEffect, useRef } from "react";

export type Hung = { id: number; url: string; wide: number; tall: number };

/** The finished sheet, turned face up. */
export function Sheet({ sheet, onClose }: { sheet: Hung; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => box.current!.showModal(), []);
  return (
    <dialog ref={box} className="sheet" aria-labelledby="sheet-title" onClose={onClose}>
      <div className="paper" style={{ aspectRatio: `${sheet.wide} / ${sheet.tall}`, "--shape": sheet.wide / sheet.tall } as object}>
        <img src={sheet.url} alt="Your sheet of marbled paper" />
        <span aria-hidden="true" />
      </div>
      <div className="note">
        <h2 id="sheet-title">The only one there is</h2>
        <p>The paper took all the ink, so the tray is empty again.</p>
        <a href={sheet.url} download="nonpareil.png">
          Save the sheet
        </a>
        <form method="dialog">
          <button>Back to the tray</button>
        </form>
      </div>
    </dialog>
  );
}
