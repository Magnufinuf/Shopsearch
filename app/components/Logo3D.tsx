// Logoen som en solid gullmynt i 3D som snurrer 360° hele tiden (innloggingssidene).
// Mynten har to forsider med kisten preget i gull og en kant av mange smale biter rundt,
// så den ser solid ut fra alle vinkler.
const SEGMENTS = 48;

function Face({ size, back }: { size: number; back?: boolean }) {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        borderRadius: "50%",
        transform: `${back ? "rotateY(180deg) " : ""}translateZ(var(--half))`,
        background: "radial-gradient(circle at 35% 30%, #fff7c8 0%, #f6cf5a 32%, #d9a62a 62%, #9c6f12 100%)",
        boxShadow: `inset 0 0 0 ${Math.round(size * 0.05)}px #c99520, inset 0 0 0 ${Math.round(size * 0.07)}px #f3d57a`,
        backfaceVisibility: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: "16%",
          background: "linear-gradient(140deg, #8a5c08 0%, #b8860b 45%, #6e4806 100%)",
          WebkitMaskImage: "url(/logo.png)",
          maskImage: "url(/logo.png)",
          WebkitMaskSize: "contain",
          maskSize: "contain",
          WebkitMaskRepeat: "no-repeat",
          maskRepeat: "no-repeat",
          WebkitMaskPosition: "center",
          maskPosition: "center",
          filter: "drop-shadow(0 1px 0 rgba(255,240,180,0.8))",
        }}
      />
    </div>
  );
}

export default function Logo3D({ size = 80 }: { size?: number }) {
  const thickness = Math.round(size * 0.16);
  const radius = size / 2;
  const segWidth = (Math.PI * size) / SEGMENTS + 0.6;
  return (
    <div className="logo3d-scene" style={{ width: size, height: size, margin: "0 auto 16px", perspective: size * 8 }} aria-hidden>
      <div
        className="logo3d-spin"
        style={{ width: "100%", height: "100%", position: "relative", transformStyle: "preserve-3d", ["--half" as string]: `${thickness / 2}px` }}
      >
        {Array.from({ length: SEGMENTS }, (_, i) => {
          const angle = (i * 360) / SEGMENTS;
          const light = 0.7 + 0.3 * Math.cos((angle * Math.PI) / 180);
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: radius - segWidth / 2,
                top: radius - thickness / 2,
                width: segWidth,
                height: thickness,
                background: "linear-gradient(90deg, #a87a16, #f2c94c 50%, #a87a16)",
                filter: `brightness(${light})`,
                transform: `rotateZ(${angle}deg) translateY(${radius - 0.5}px) rotateX(90deg)`,
              }}
            />
          );
        })}
        <Face size={size} />
        <Face size={size} back />
      </div>
      <style>{`
        .logo3d-spin { animation: logo3d-rotate 5s linear infinite; }
        @keyframes logo3d-rotate { from { transform: rotateY(0deg); } to { transform: rotateY(360deg); } }
        @media (prefers-reduced-motion: reduce) { .logo3d-spin { animation: none; } }
      `}</style>
    </div>
  );
}
