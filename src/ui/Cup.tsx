import { useId } from "react";

export function Cup({ rank, fill = 0 }: { rank: number; fill?: number }) {
  const id = useId();
  const glass = "url(#" + id + "g)",
    rim = "url(#" + id + "r)";
  const level = 42 - fill * 0.3;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 60 52"
      width={[32, 42, 52][rank]}
      className="cup-art"
    >
      <defs>
        <linearGradient id={id + "g"}>
          {[
            "#6d4833",
            "#ffe2bd",
            "#8b7669",
            "#fff5de",
            "#554c49",
            "#938276",
            "#4c3b38",
            "#fff4df",
            "#9c7055",
          ].map((c, i) => (
            <stop
              key={i}
              offset={i / 8}
              stopColor={c}
              stopOpacity={
                [0.95, 0.85, 0.32, 0.6, 0.22, 0.46, 0.3, 0.85, 0.9][i]
              }
            />
          ))}
        </linearGradient>
        <linearGradient id={id + "r"}>
          <stop stopColor="#bb8042" />
          <stop offset=".25" stopColor="#fff6e2" />
          <stop offset=".65" stopColor="#bd926c" />
          <stop offset=".86" stopColor="#fff" />
          <stop offset="1" stopColor="#b67336" />
        </linearGradient>
      </defs>
      <ellipse cx="30" cy="45" rx="22" ry="5" fill="#130901" opacity=".37" />
      <path d="M6 11L10 42C12 50 48 50 50 42L54 11" stroke={rim} fill={glass} />
      <ellipse
        cx="30"
        cy="41"
        rx="20"
        ry="6"
        fill={glass}
        stroke={rim}
        strokeWidth="1.6"
      />
      {fill > 0 && (
        <>
          <path
            d={`M${11 - fill * 0.03} ${level} L11 41 Q30 50 49 41 L${49 + fill * 0.03} ${level}Z`}
            fill="#121013"
          />
          <ellipse
            cx="30"
            cy={level}
            rx={19 + fill * 0.03}
            ry="5"
            fill="#292327"
            stroke="#84766a"
          />
        </>
      )}
      <path d="M10 15L13 40M48 17L46 39" stroke="white" opacity=".55" />
      <ellipse
        cx="30"
        cy="11"
        rx="26"
        ry="8"
        fill={glass}
        stroke={rim}
        strokeWidth="2"
      />
      <ellipse
        cx="30"
        cy="10"
        rx="23"
        ry="6"
        fill="#271c17"
        opacity={fill === 100 ? 0.85 : 0.34}
        stroke="#fff4e3"
      />
      <path d="M7 12Q18 20 44 17" stroke="white" fill="none" opacity=".7" />
    </svg>
  );
}
