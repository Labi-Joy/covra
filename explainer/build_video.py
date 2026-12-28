#!/usr/bin/env python3
"""
Builds covra-explainer.mp4 by:
  1. Generating per-scene TTS audio via edge-tts (Aria Neural, confident female)
  2. Recording the HTML explainer as a silent WebM via Playwright
  3. Merging audio + video into a final MP4 with ffmpeg
"""

import asyncio, subprocess, os, time

BUILD = "/home/labidev/Hackathons/blend-cover/explainer/video_build"
OUT   = "/home/labidev/Hackathons/blend-cover/explainer/covra-explainer.mp4"
URL   = "http://localhost:3001/explainer.html"
VOICE = "en-US-AriaNeural"
RATE  = "+8%"   # slightly faster = confident

DURATIONS = [6500, 9000, 10000, 8000, 10000, 10000, 9000, 10000, 8000]
TOTAL_MS  = sum(DURATIONS)          # 80000 ms
VIDEO_SEC = TOTAL_MS / 1000 + 3    # 83s with tail buffer

# Narration starts 0.8s after each scene starts (lets animation lead)
NARRATION_DELAY_MS = 800

NARRATION = [
    # 1 — The Problem
    "When you lend USDC on Blend, you're exposed. Borrowers default. The pool writes down. And the entire loss falls on you. Until now, lenders had no hedge.",
    # 2 — How Blend Works
    "Here's how Blend works. You deposit USDC, and the pool mints bTokens representing your share. As borrowers repay with interest, b_rate rises, and your bTokens gain value. But the reverse is also true.",
    # 3 — The Risk
    "Watch this. When borrowers default, b_rate drops below the last checkpoint. At minus eighteen hundred basis points, lenders take the full hit. No protection. No safety net. The loss is yours.",
    # 4 — Covra
    "Covra changes that. It's a credit default swap built on Stellar, watching every Blend pool. The moment b_rate drops ten or more basis points from checkpoint, it fires automatically. No claim form. No committee. On-chain.",
    # 5 — Two Roles
    "There are two ways in. As a lender, you pay a 3% annual premium — prorated to 7 days — and your position is fully covered. As an underwriter, you back that cover and earn those premiums as yield. The more lenders deposit, the higher your APY.",
    # 6 — Loss Event
    "Here's what happens on a default. The Protected Vault holds covered lender deposits. The Market Contract monitors b_rate around the clock. When a drop triggers, it pulls capital from the Underwriting Vault and pays covered lenders automatically. Pro-rata. One transaction.",
    # 7 — The Numbers
    "The trigger is 10 basis points — precise enough to catch real defaults, too tight for rounding noise. Lenders pay 3% annual, prorated to a 7-day cover window. And on default, covered lenders receive up to 90% of their share of the write-down.",
    # 8 — Get Started
    "To try it on testnet: connect a Stellar wallet — Varial, xBull, or Lobstr. Get free XLM from Friendbot and mint 1000 test USDC. Choose your role and deposit. If a loss event fires, one click to claim. The full demo runs in under 5 minutes.",
    # 9 — CTA
    "Covra. Credit default swaps for Blend v2 lenders. Permissionless, automated, on-chain. Live on Stellar testnet now. covra dash protocol dot vercel dot app.",
]


# ── Step 1: Generate TTS audio ────────────────────────────────────────────────
async def generate_audio():
    import edge_tts
    print("Generating TTS audio for 9 scenes...")
    for i, text in enumerate(NARRATION):
        out_path = f"{BUILD}/scene{i+1}.mp3"
        if os.path.exists(out_path):
            print(f"  Scene {i+1}: cached")
            continue
        communicate = edge_tts.Communicate(text, VOICE, rate=RATE)
        await communicate.save(out_path)
        print(f"  Scene {i+1}: done")


# ── Step 2: Record video with Playwright ──────────────────────────────────────
async def record_video():
    from playwright.async_api import async_playwright

    webm_path = f"{BUILD}/explainer_raw.webm"
    if os.path.exists(webm_path):
        print(f"Video already recorded: {webm_path}")
        return webm_path

    print(f"Recording {VIDEO_SEC}s of video...")
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=False)
        ctx = await browser.new_context(
            viewport={"width": 1280, "height": 720},
            record_video_dir=BUILD,
            record_video_size={"width": 1280, "height": 720},
        )
        page = await ctx.new_page()
        await page.goto(URL)
        # Let it play through all scenes
        await asyncio.sleep(VIDEO_SEC)
        await ctx.close()
        await browser.close()

    # Playwright saves the webm with a generated name -- find it
    webms = [f for f in os.listdir(BUILD) if f.endswith(".webm")]
    if not webms:
        raise RuntimeError("No webm found in build dir")
    webm_name = sorted(webms)[-1]
    src = f"{BUILD}/{webm_name}"
    os.rename(src, webm_path)
    print(f"Video saved: {webm_path}")
    return webm_path


# ── Step 3: Build merged audio track ─────────────────────────────────────────
def build_audio_track():
    merged = f"{BUILD}/narration.mp3"
    if os.path.exists(merged):
        print("Audio track cached")
        return merged

    print("Mixing narration audio track...")

    # Compute delay (ms) for each scene's narration
    offsets_ms = []
    t = 0
    for dur in DURATIONS:
        offsets_ms.append(t + NARRATION_DELAY_MS)
        t += dur

    # Build ffmpeg filter_complex with adelay per scene
    inputs = []
    filter_parts = []
    mix_inputs = ""
    for i in range(9):
        inputs += ["-i", f"{BUILD}/scene{i+1}.mp3"]
        delay = offsets_ms[i]
        filter_parts.append(f"[{i}:a]adelay={delay}|{delay}[a{i}]")
        mix_inputs += f"[a{i}]"

    filter_complex = ";".join(filter_parts) + ";" + mix_inputs + f"amix=inputs=9:duration=longest:normalize=0[aout]"

    cmd = (
        ["ffmpeg", "-y"]
        + inputs
        + [
            "-filter_complex", filter_complex,
            "-map", "[aout]",
            "-t", str(TOTAL_MS / 1000 + 2),
            merged,
        ]
    )
    subprocess.run(cmd, check=True)
    print(f"Audio track: {merged}")
    return merged


# ── Step 4: Mux video + audio ─────────────────────────────────────────────────
def mux(webm_path, audio_path):
    print(f"Muxing to {OUT} ...")
    subprocess.run([
        "ffmpeg", "-y",
        "-i", webm_path,
        "-i", audio_path,
        "-c:v", "libx264", "-preset", "fast", "-crf", "18",
        "-c:a", "aac", "-b:a", "192k",
        "-shortest",
        OUT,
    ], check=True)
    size_mb = os.path.getsize(OUT) / 1_000_000
    print(f"Done: {OUT}  ({size_mb:.1f} MB)")


# ── Main ──────────────────────────────────────────────────────────────────────
async def main():
    os.makedirs(BUILD, exist_ok=True)
    await generate_audio()
    webm = await record_video()
    audio = build_audio_track()
    mux(webm, audio)

asyncio.run(main())
