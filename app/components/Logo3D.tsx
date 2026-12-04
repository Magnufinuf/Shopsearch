// Kiste-logoen i gull, i solid 3D, som snurrer 360° hele tiden (innloggingssidene).
// - forsiden og baksiden er logoen farget gull (detaljene beholdes)
// - tykkelsen er lag av kistens form i mørkere gull stablet bakover
// - sideveggene er smale plan på tvers, hver med sin stripe av kistens form,
//   så kisten er solid også når den står rett på siden
const DEPTH_LAYERS = 14;
const SIDE_SLICES = 36;

const GOLD_FILTER = "sepia(1) saturate(2.6) hue-rotate(2deg) brightness(1.08) contrast(1.05)";
const SIDE_GRADIENT = "linear-gradient(180deg, #e9bf45 0%, #b8860b 55%, #7a5508 100%)";

function maskStyle(size: string, position: string): React.CSSProperties {
  return {
    WebkitMaskImage: "url(/logo.png)",
    maskImage: "url(/logo.png)",
    WebkitMaskRepeat: "no-repeat",
    maskRepeat: "no-repeat",
    WebkitMaskSize: size,
    maskSize: size,
    WebkitMaskPosition: position,
    maskPosition: position,
  };
}

export default function Logo3D({ size = 80 }: { size?: number }) {
  const depth = Math.round(size * 0.32);
  const slice = size / SIDE_SLICES;
  const stretch = depth / slice; // hvor mye en stripe av logoen strekkes for å dekke tykkelsen

  return (
    <div className="logo3d-scene" style={{ width: size, height: size, margin: "0 auto 16px", perspective: size * 8 }} aria-hidden>
      <div className="logo3d-spin" style={{ width: "100%", height: "100%", position: "relative", transformStyle: "preserve-3d" }}>
        {/* Tykkelsen: kistens form i mørkere gull */}
        {Array.from({ length: DEPTH_LAYERS }, (_, i) => {
          const z = depth / 2 - ((i + 1) * depth) / (DEPTH_LAYERS + 1);
          return (
            <div
              key={`d${i}`}
              style={{ position: "absolute", inset: 0, background: SIDE_GRADIENT, filter: "brightness(0.8)", transform: `translateZ(${z}px)`, ...maskStyle("contain", "center") }}
            />
          );
        })}

        {/* Sideveggene: én stripe av kistens form per plan, strukket over tykkelsen */}
        {Array.from({ length: SIDE_SLICES }, (_, i) => (
          <div
            key={`s${i}`}
            style={{
              position: "absolute",
              top: 0,
              left: i * slice + slice / 2 - depth / 2,
              width: depth,
              height: size,
              background: SIDE_GRADIENT,
              filter: "brightness(0.9)",
              transform: "rotateY(90deg)",
              ...maskStyle(`${size * stretch}px ${size}px`, `${-i * slice * stretch}px 0px`),
            }}
          />
        ))}

        {/* Forside og bakside: logoen i gull */}
        {[false, true].map((back) => (
          <img
            key={back ? "back" : "front"}
            src="/logo.png"
            alt=""
            draggable={false}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "contain",
              filter: GOLD_FILTER,
              transform: `${back ? "rotateY(180deg) " : ""}translateZ(${depth / 2}px)`,
            }}
          />
        ))}
      </div>
      <style>{`
        .logo3d-spin { animation: logo3d-rotate 6s linear infinite; }
        @keyframes logo3d-rotate { from { transform: rotateY(0deg); } to { transform: rotateY(360deg); } }
        @media (prefers-reduced-motion: reduce) { .logo3d-spin { animation: none; } }
      `}</style>
    </div>
  );
}
