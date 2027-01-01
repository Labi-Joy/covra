"use client";

import { useState } from "react";

const VIDEO_ID = "kfuf5WEespg";

export function VideoSection() {
  const [playing, setPlaying] = useState(false);

  return (
    <section id="explainer" className="relative py-24 lg:py-32 overflow-hidden" style={{ background: "#FBF6EC" }}>
      <div className="max-w-[1400px] mx-auto px-6 lg:px-12">

        <div className="mb-12">
          <span className="inline-flex items-center gap-3 text-sm font-mono mb-6" style={{ color: "rgba(10,30,30,0.4)" }}>
            <span className="w-8 h-px" style={{ background: "rgba(10,30,30,0.2)" }} />
            See it in action
          </span>
          <h2 className="text-4xl lg:text-6xl font-bold tracking-tight leading-[0.95]" style={{ color: "#0A1E1E" }}>
            How Covra works.
            <br />
            <span style={{ color: "rgba(10,30,30,0.35)" }}>In 2 minutes.</span>
          </h2>
          <p className="mt-5 text-base max-w-lg leading-relaxed" style={{ color: "rgba(10,30,30,0.55)" }}>
            From Blend pool mechanics to automatic loss settlement, the full picture from start to finish.
          </p>
        </div>

        <div
          className="relative w-full border overflow-hidden"
          style={{
            aspectRatio: "16/9",
            background: "#0A1E1E",
            borderColor: "rgba(10,30,30,0.15)",
          }}
        >
          {playing ? (
            <iframe
              className="absolute inset-0 w-full h-full"
              src={`https://www.youtube.com/embed/${VIDEO_ID}?autoplay=1&rel=0&playsinline=1`}
              title="Covra - How It Works"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          ) : (
            <button
              onClick={() => setPlaying(true)}
              className="absolute inset-0 w-full h-full group focus:outline-none"
              aria-label="Play video"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://img.youtube.com/vi/${VIDEO_ID}/maxresdefault.jpg`}
                alt="Covra explainer thumbnail"
                className="absolute inset-0 w-full h-full object-cover opacity-60 group-hover:opacity-75 transition-opacity duration-300"
              />

              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />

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

              <div
                className="absolute bottom-4 right-4 px-2 py-1 font-mono text-xs"
                style={{ background: "rgba(0,0,0,0.6)", color: "rgba(242,224,188,0.7)" }}
              >
                2:14
              </div>
            </button>
          )}

          <div className="absolute top-0 right-0 w-16 h-16 border-b border-l pointer-events-none" style={{ borderColor: "rgba(10,30,30,0.15)" }} />
          <div className="absolute bottom-0 left-0 w-16 h-16 border-t border-r pointer-events-none" style={{ borderColor: "rgba(10,30,30,0.15)" }} />
        </div>

        <p className="text-sm mt-5 max-w-2xl leading-relaxed" style={{ color: "rgba(10,30,30,0.7)" }}>
          This video shows an earlier version. Today the premium runs from 1% to 3% a year, you choose up to 8 weeks of
          cover, and a loss counts from a 1 basis point drop.
        </p>
        <p className="text-xs font-mono mt-5" style={{ color: "rgba(10,30,30,0.35)" }}>
          Narrated walkthrough · Stellar Testnet · No real funds
        </p>
      </div>
    </section>
  );
}
