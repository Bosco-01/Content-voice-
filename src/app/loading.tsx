/** Custom loading screen: an equaliser that rises and falls in a wave. */
export default function Loading() {
  return (
    <div className="loader" role="status" aria-label="Loading">
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
        <div className="loader-bars" aria-hidden="true">
          {Array.from({ length: 7 }, (_, i) => (
            <i key={i} style={{ ["--i" as string]: i } as React.CSSProperties} />
          ))}
        </div>
        <span className="dim" style={{ fontSize: 13, letterSpacing: "0.14em", textTransform: "uppercase" }}>
          Tuning voices
        </span>
      </div>
    </div>
  );
}
