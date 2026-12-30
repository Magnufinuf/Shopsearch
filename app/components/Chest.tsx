"use client";
// Kista fra logoen, tegnet så lokket kan åpnes. open: 0 = lukket, 1 = helt åpen.

type Point = [number, number];

// Retningene i tegningen, målt fra logoen: langs fronten, innover i kista og rett opp.
const LONG: Point = [452, 108];
const DEEP: Point = [250, -83];
const CORNER: Point = [265, 560];
const DEPTH = 300;
const OPEN_ANGLE = (105 * Math.PI) / 180;

const at = (along: number, inward: number, up: number): Point => [
  CORNER[0] + along * LONG[0] + inward * DEEP[0],
  CORNER[1] + along * LONG[1] + inward * DEEP[1] - up,
];

const path = (points: Point[], close = true) =>
  points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("") + (close ? "Z" : "");

// Et punkt på lokket etter at det er dreid om hengslene bakerst.
function onLid(along: number, inward: number, up: number, angle: number): Point {
  const y = (inward - 1) * DEPTH;
  const turnedY = y * Math.cos(angle) + up * Math.sin(angle);
  const turnedUp = -y * Math.sin(angle) + up * Math.cos(angle);
  return at(along, 1 + turnedY / DEPTH, turnedUp);
}

// Omrisset rundt en samling punkter.
function outline(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const p of list) {
      while (out.length > 1) {
        const [a, b] = out.slice(-2);
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...half(sorted), ...half([...sorted].reverse())];
}

export default function Chest({ open, size = 240 }: { open: number; size?: number }) {
  const angle = open * OPEN_ANGLE;
  const arc = Array.from({ length: 17 }, (_, i) => (i / 16) * Math.PI);
  const end = (along: number) => arc.map((a) => onLid(along, (1 - Math.cos(a)) / 2, Math.sin(a) * 135, angle));
  const near = end(1);
  const lid = (
    <g fill="var(--background)">
      <path d={path(outline([...end(0), ...near]))} />
      <path d={path(near)} />
      {/* Kanten på lokket. Åpent ser man rett inn i det. */}
      <path d={path([onLid(0, 0, 0, angle), onLid(1, 0, 0, angle), onLid(1, 1, 0, angle), onLid(0, 1, 0, angle)])} fillOpacity={open > 0.35 ? 1 : 0} strokeOpacity={open > 0.35 ? 1 : 0} />
      <path d={path([onLid(0, 0, 0, angle), onLid(1, 0, 0, angle)], false)} />
    </g>
  );
  const isOpen = open > 0.02;

  return (
    <svg viewBox="215 130 830 830" width={size} height={size} aria-hidden="true" fill="none" stroke="#F26A35" strokeWidth={38} strokeLinejoin="round" strokeLinecap="round" style={{ display: "block", overflow: "visible" }}>
      {isOpen && lid}
      {isOpen && <path d={path([at(0, 0, 0), at(1, 0, 0), at(1, 1, 0), at(0, 1, 0)])} fill="#3A2A1F" />}
      <path d={path([at(0, 0, 0), at(1, 0, 0), at(0.98, 0.04, -245), at(0.08, 0.04, -245)])} fill="var(--background)" />
      <path d={path([at(1, 0, 0), at(1, 1, 0), at(0.96, 0.9, -245), at(0.98, 0.04, -245)])} fill="var(--background)" />
      {!isOpen && lid}
      <path d="M463 588h96v92l-48 42-48-42z" fill="#F26A35" stroke="var(--background)" strokeWidth={14} />
      <path d="M511 626a17 17 0 0 1 9 31l6 34h-30l6-34a17 17 0 0 1 9-31z" fill="var(--background)" stroke="none" />
    </svg>
  );
}
