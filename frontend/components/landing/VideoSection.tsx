"use client";

import { useState } from "react";

const VIDEO_ID = "kfuf5WEespg";

export function VideoSection() {
  const [playing, setPlaying] = useState(false);

  return (
    <section className="py-24 px-6" style={{ background: "var(--background)" }}>
      <div className="max-w-4xl mx-auto">

        {/* Heading */}
        <div className="text-center mb-10">
          <p className="text-xs font-mono uppercase tracking-widest text-foreground/35 mb-3">
            See it in action
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold text-hi leading-tight">
            How Covra works — in 2 minutes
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
              src={`https://www.youtube-nocookie.com/embed/${VIDEO_ID}?autoplay=1&rel=0&playsinline=1`}
              title="Covra — How It Works"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          ) : (
            <button
              onClick={() => setPlaying(true)}
              className="absolute inset-0 w-full h-full group focus:outline-none"
              aria-label="Play video"
            >
              {/* YouTube thumbnail */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://img.youtube.com/vi/${VIDEO_ID}/maxresdefault.jpg`}
                alt="Covra explainer thumbnail"
                className="absolute inset-0 w-full h-full object-cover opacity-70 group-hover:opacity-80 transition-opacity duration-300"
              />

              {/* Gradient overlay */}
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
                2:15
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
