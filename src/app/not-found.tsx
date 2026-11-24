import Link from "next/link";

export default function NotFound() {
  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24, textAlign: "center" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
        <div className="loader-bars" aria-hidden="true" style={{ height: 36, opacity: 0.6 }}>
          {Array.from({ length: 5 }, (_, i) => (
            <i key={i} style={{ ["--i" as string]: i } as React.CSSProperties} />
          ))}
        </div>
        <h1 className="display h1">This page went quiet</h1>
        <p className="muted">The link may be old, or the page moved.</p>
        <Link href="/" className="btn btn-primary">
          Go home
        </Link>
      </div>
    </main>
  );
}
