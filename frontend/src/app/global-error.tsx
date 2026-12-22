"use client";

/** Last-resort boundary when the root layout itself fails. Must define html and body. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#fff4e0", color: "#0b1e4a" }}>
        <main style={{ maxWidth: 640, margin: "0 auto", padding: "48px 20px" }}>
          <h1 style={{ fontSize: 32, textTransform: "uppercase" }}>Could not load</h1>
          <p>{error.message || "The app failed to render."}</p>
          <button type="button" onClick={reset} style={{ marginTop: 16, padding: "10px 16px" }}>
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
