import { Inter } from 'next/font/google';
import { img, u } from './ui';

/** Only the "Marketing" caption of the artwork is live text in the design, set in Inter. */
const inter = Inter({ subsets: ['latin'], weight: '600', display: 'swap' });

/*
 * The Fourth Dimension graphic, rebuilt from the Figma pieces so it matches the design exactly.
 * Coordinates are in design pixels with the origin at the top-left of the .ll-art box.
 */
const RECTS = [
  { src: 'fd-rect-1.svg', x: 142.11, y: 107.55, w: 182.612, h: 172.528, iw: 90.893, ih: 161.519, deg: 50.79 },
  { src: 'fd-rect-2.svg', x: 148.39, y: 233.44, w: 186.624, h: 165.001, iw: 93.686, ih: 161.519, deg: 121.97 },
  { src: 'fd-rect-3.svg', x: 142.47, y: 369.68, w: 186.108, h: 182.752, iw: 99.496, ih: 161.519, deg: 47.19 },
];
const CIRCLES = [
  { src: 'fd-circle-1.svg', x: 233.71, y: 17.27 },
  { src: 'fd-circle-2.svg', x: 22, y: 158.58 },
  { src: 'fd-circle-3.svg', x: 241.64, y: 266.65 },
  { src: 'fd-circle-4.svg', x: 38.86, y: 425.81 },
];
const MARKS = [
  { src: 'fd-label-design.svg', x: 298.17, y: 144.06, w: 65.4, h: 14.54 },
  { src: 'fd-icon-design.svg', x: 304.11, y: 62.54, w: 53.98, h: 64.4 },
  { src: 'fd-label-develop.svg', x: 81.44, y: 288.49, w: 75.42, h: 13.84 },
  { src: 'fd-icon-develop.svg', x: 85.5, y: 208.66, w: 66.8, h: 65.5 },
  { src: 'fd-icon-marketing.svg', x: 103.04, y: 473.24, w: 64.9, h: 65 },
  { src: 'fd-icon-optimise.svg', x: 308.57, y: 321.26, w: 59.993, h: 58.371 },
  { src: 'fd-label-optimise.svg', x: 297.67, y: 391.6, w: 82.304, h: 13.883 },
];
const CIRCLE = 194.356;

const abs = { position: 'absolute' } as const;

export function FourthDimensionArt() {
  return (
    <div className="ll-art-box" role="img" aria-label="The Fourth Dimension framework: Design, Develop, Optimise, Marketing">
      <div className="ll-art" aria-hidden="true">
        {RECTS.map((r) => (
          <div
            key={r.src}
            style={{ ...abs, left: u(r.x), top: u(r.y), width: u(r.w), height: u(r.h), display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <div style={{ flex: 'none', transform: `rotate(${r.deg}deg)` }}>
              <div style={{ position: 'relative', width: u(r.iw), height: u(r.ih) }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img(r.src)} alt="" style={{ ...abs, inset: 0, width: '100%', height: '100%' }} />
              </div>
            </div>
          </div>
        ))}
        {CIRCLES.map((c) => (
          <div key={c.src} style={{ ...abs, left: u(c.x), top: u(c.y), width: u(CIRCLE), height: u(CIRCLE) }}>
            <div style={{ position: 'relative', width: '100%', height: '100%', transform: 'rotate(90deg)' }}>
              <div style={{ ...abs, inset: '-32.64% -28.85% -56.03% -59.82%' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img(c.src)} alt="" style={{ display: 'block', width: '100%', height: '100%' }} />
              </div>
            </div>
          </div>
        ))}
        {MARKS.map((m) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={m.src} src={img(m.src)} alt="" style={{ ...abs, left: u(m.x), top: u(m.y), width: u(m.w), height: u(m.h) }} />
        ))}
        <span
          className={inter.className}
          style={{
            ...abs,
            left: u(79),
            top: u(543.67),
            width: u(123),
            height: u(30),
            display: 'flex',
            alignItems: 'center',
            fontSize: u(19.296),
            lineHeight: u(25.375),
            textTransform: 'uppercase',
            color: '#fff',
          }}
        >
          Marketing
        </span>
      </div>
    </div>
  );
}
