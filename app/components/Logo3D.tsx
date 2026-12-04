// Logoen i 3D som snurrer 360° hele tiden (innloggingssidene).
// Tykkelsen lages av flere lag av samme bilde stablet bakover, de innerste litt mørkere.
const LAYERS = 10;

export default function Logo3D({ size = 72 }: { size?: number }) {
  const depth = Math.max(6, Math.round(size / 8));
  return (
    <div className="logo3d-scene" style={{ width: size, height: size, margin: "0 auto 14px", perspective: size * 8 }} aria-hidden>
      <div className="logo3d-spin" style={{ width: "100%", height: "100%", position: "relative", transformStyle: "preserve-3d" }}>
        {Array.from({ length: LAYERS }, (_, i) => {
          const z = depth / 2 - (i * depth) / (LAYERS - 1);
          const face = i === 0 || i === LAYERS - 1;
          return (
            <img
              key={i}
              src="/logo.png"
              alt=""
              draggable={false}
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "contain",
                transform: `translateZ(${z}px)`,
                filter: face ? undefined : "brightness(0.55)",
              }}
            />
          );
        })}
      </div>
      <style>{`
        .logo3d-spin { animation: logo3d-rotate 6s linear infinite; }
        @keyframes logo3d-rotate { from { transform: rotateY(0deg); } to { transform: rotateY(360deg); } }
        @media (prefers-reduced-motion: reduce) { .logo3d-spin { animation: none; } }
      `}</style>
    </div>
  );
}
