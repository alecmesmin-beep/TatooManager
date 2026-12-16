export function Sun() {
  return (
    <svg
      aria-hidden="true"
      viewBox="-200 -120 400 240"
      className="art"
      fill="none"
      stroke="currentColor"
    >
      {[83, 104, 144, 184].map((r) => (
        <circle
          key={r}
          r={r}
          opacity=".45"
          strokeDasharray={r === 104 ? "2 5" : undefined}
        />
      ))}
      {Array.from({ length: 72 }, (_, i) => (
        <path
          key={i}
          transform={"rotate(" + i * 5 + ")"}
          d={
            i % 6 === 0
              ? "M0 39 L4 55 L0 79 L-4 55Z M0 79V96"
              : i % 2
                ? "M0 40V55"
                : "M0 40V68"
          }
        />
      ))}
      <circle r="35" fill="currentColor" />
      <circle r="30" stroke="#203435" strokeWidth=".7" />
      {[
        [-122, -37, 1],
        [124, 32, 1.3],
        [85, -83, 0.55],
        [-89, 75, 0.65],
        [-170, 30, 0.4],
        [162, -50, 0.5],
      ].map(([x, y, k]) => (
        <path
          key={x}
          transform={"translate(" + x + " " + y + ") scale(" + k + ")"}
          fill="currentColor"
          d="M0 -19 Q1 -1 13 0 Q1 1 0 19 Q-1 1 -13 0 Q-1 -1 0 -19"
        />
      ))}
    </svg>
  );
}
