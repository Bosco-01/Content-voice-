import { Logo } from "@/components/Logo";

/** Custom loading screen: the logo ribbon ripples while the wordmark shimmers. */
export default function Loading() {
  return (
    <div className="loader" role="status" aria-label="Loading">
      <div className="loader-logo">
        <Logo size={34} stacked intro />
        <span className="dim" style={{ fontSize: 12, letterSpacing: "0.16em", textTransform: "uppercase" }}>
          Every voice deserves to be heard
        </span>
      </div>
    </div>
  );
}
