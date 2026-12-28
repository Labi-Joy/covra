"use client";

import { useState } from "react";

// After uploading to YouTube, replace this with your actual video ID
// e.g. if your URL is youtube.com/watch?v=abc123XYZ  →  VIDEO_ID = "abc123XYZ"
const VIDEO_ID = "YOUR_YOUTUBE_VIDEO_ID";

export function VideoSection() {
  const [playing, setPlaying] = useState(false);

  const thumbUrl = `https://img.youtube.com/vi/${VIDEO_ID}/maxresdefault.jpg`;

  return (
    <section className="py-24 px-6" style={{ background: "var(--background)" }}>
      <div className="max-w-4xl mx-auto">

        {/* Heading */}
        <div className="text-center mb-10">
          <p className="text-xs font-mono uppercase tracking-widest text-foreground/35 mb-3">
            See it in action
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold text-hi leading-tight">
            How Covra works — in 90 seconds
          </h2>
          <p className="mt-3 text-sm text-mid max-w-xl mx-auto">
            From Blend pool mechanics to automatic loss settlement — the full picture, start to finish.
          </p>
        </div>

        {/* Video container */}
        <div
          className="relative w-full rounded-2xl overflow-hidden border border-line"
          style={{ aspectRatio: "16/9", background: "#0A1E1E" }}
        >
          {playing ? (
            <iframe
              className="absolute inset-0 w-full h-full"
              src={`https://www.youtube-nocookie.com/embed/${VIDEO_ID}?autoplay=1&rel=0&modestbranding=1&color=white`}
              title="Covra — How It Works"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            /* Click-to-play overlay */
            <button
              onClick={() => setPlaying(true)}
              className="absolute inset-0 w-full h-full group focus:outline-none"
              aria-label="Play video"
            >
              {/* Thumbnail */}
              {VIDEO_ID !== "YOUR_YOUTUBE_VIDEO_ID" && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={thumbUrl}
                  alt="Video thumbnail"
                  className="absolute inset-0 w-full h-full object-cover opacity-60 group-hover:opacity-70 transition-opacity duration-300"
                />
              )}

              {/* Branded overlay when no thumbnail yet */}
              {VIDEO_ID === "YOUR_YOUTUBE_VIDEO_ID" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3"
                  style={{ background: "linear-gradient(135deg, #0A1E1E 0%, #083F3F 100%)" }}>
                  <div className="text-5xl font-bold tracking-tight" style={{ color: "#F2E0BC" }}>
                    covra.
                  </div>
                  <div className="text-xs font-mono uppercase tracking-widest" style={{ color: "rgba(242,224,188,0.4)" }}>
                    Credit Default Swap · Stellar · Blend v2
                  </div>
                </div>
              )}

              {/* Dark gradient over thumbnail */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />

              {/* Play button */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div
                  className="w-16 h-16 rounded-full flex items-center justify-center transition-all duration-200 group-hover:scale-110"
                  style={{
                    background: "#F3521B",
                    boxShadow: "0 8px 32px rgba(243,82,27,0.45)",
                  }}
                >
                  {/* Triangle play icon */}
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                    <path d="M6 4l12 6-12 6V4z" fill="#F2E0BC" />
                  </svg>
                </div>
              </div>

              {/* Duration badge */}
              <div
                className="absolute bottom-4 right-4 px-2 py-1 rounded font-mono text-xs"
                style={{ background: "rgba(0,0,0,0.6)", color: "rgba(242,224,188,0.7)" }}
              >
                1:24
              </div>
            </button>
          )}
        </div>

        {/* Below-video note */}
        <p className="text-center text-xs font-mono text-foreground/30 mt-4 tracking-wide">
          Narrated walkthrough · Stellar Testnet · No real funds
        </p>
      </div>
    </section>
  );
}
