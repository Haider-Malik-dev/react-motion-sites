import type { ReactNode } from "react";

const SOURCE = "https://github.com/Haider-Malik-dev/react-motion-sites/tree/main/src/sites";

type Props = { brand: string; slug: string; thing?: string; children?: ReactNode };

/** Every site ends with this, so nobody takes an invented business for a real one. */
export function ConceptNote({ brand, slug, thing = "business", children }: Props) {
  return (
    <p className="concept-note">
      {brand} is not a real {thing}. This is a concept design by Malik Haider. {children}{" "}
      <a href={`${SOURCE}/${slug}`}>See the code</a> or{" "}
      <a href={import.meta.env.BASE_URL}>look at the other designs</a>.
    </p>
  );
}
