import type { CSSProperties } from 'react';
import Link from 'next/link';

/** Hand the design numbers of a block to local-landing.css as CSS variables. */
export const vars = (values: Record<string, number | string>) => values as CSSProperties;

/** A length in design pixels (1 = 1px on the 1564px Figma canvas); see local-landing.css. */
export const u = (n: number) => `calc(var(--u) * ${n})`;

/** Running text that may contain internal links. */
export type Part = string | { href: string; text: string };

export const plainText = (parts: Part[]) => parts.map((p) => (typeof p === 'string' ? p : p.text)).join('');

export function Rich({ parts }: { parts: Part[] }) {
  return (
    <>
      {parts.map((part, i) =>
        typeof part === 'string' ? (
          part
        ) : (
          <Link key={i} href={part.href} className="ll-link-blue">
            {part.text}
          </Link>
        )
      )}
    </>
  );
}

/** The circled arrow used by the buttons. `flat` is the unrotated one used by the plain text link. */
export function ArrowCircle({ flat = false }: { flat?: boolean }) {
  return (
    <span className={flat ? 'll-arrow ll-arrow-flat' : 'll-arrow'} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/local-landing/arrow-circle.svg" alt="" width={19} height={19} />
    </span>
  );
}

export const img = (name: string) => `/images/local-landing/${name}`;
