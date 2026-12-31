"use client";
// Kista på «For deg», laget i 3D. Hele åpningen ligger i ett bilde med 4 x 4 ruter. open: 0 = lukket, 1 = helt åpen.

const CLOSED = "/kiste-lukket.webp";
const FRAMES = "/kiste-apnes.webp";
const COLUMNS = 4;
const LAST_FRAME = 15;
const OPEN_FRAME = 14; // den siste ruta er litt lenger enn åpen, til fjæringen

let loading: Promise<void> | null = null;
let failed = false;

// Henter bildet av åpningen, så lokket går jevnt opp. Feiler det, blir kista stående lukket, men klærne kommer likevel.
export function loadChest(): Promise<void> {
  if (!loading) {
    const image = new Image();
    image.src = FRAMES;
    loading = image.decode().then(
      () => {
        failed = false;
      },
      () => {
        failed = true;
        loading = null;
      }
    );
  }
  return loading;
}

export default function Chest({ open }: { open: number }) {
  const frame = failed ? 0 : Math.min(LAST_FRAME, Math.max(0, Math.round(open * OPEN_FRAME)));
  const column = frame % COLUMNS;
  const row = Math.floor(frame / COLUMNS);
  return (
    <span
      aria-hidden="true"
      className="sc-chest-picture"
      style={
        frame === 0
          ? { backgroundImage: `url(${CLOSED})` }
          : {
              backgroundImage: `url(${FRAMES})`,
              backgroundSize: `${COLUMNS * 100}% ${COLUMNS * 100}%`,
              backgroundPosition: `${(column / (COLUMNS - 1)) * 100}% ${(row / (COLUMNS - 1)) * 100}%`,
            }
      }
    />
  );
}
