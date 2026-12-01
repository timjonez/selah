#!/usr/bin/env python3
"""
Synthesize three warm, seamless-looping contemplative ambient soundscapes
into /home/tim/Projects/selah/assets/audio/ using pure Python (no external deps).

Tracks:
  1. cathedral_drone.wav  - Warm D-major open-fifth velvet pad with slow shimmer
  2. still_waters.wav     - Filtered pink/brown gentle rain & low harmonic warmth
  3. harp_stillness.wav   - Soft contemplative D-pentatonic resonant overtones
"""

import array
import math
import random
import wave
from pathlib import Path

OUT_DIR = Path("/home/tim/Projects/selah/assets/audio")
OUT_DIR.mkdir(parents=True, exist_ok=True)

SAMPLE_RATE = 22050
DURATION_SEC = 16.0  # Integer cycles ensure 100% seamless zero-click loop
NUM_SAMPLES = int(SAMPLE_RATE * DURATION_SEC)


def write_wav(path: Path, samples: list[float], sample_rate: int = SAMPLE_RATE):
    # Normalize softly to avoid harshness (~ -10 dB headroom, calm ambient feel)
    peak = max((abs(s) for s in samples), default=1.0) or 1.0
    scale = 0.42 / peak
    pcm = array.array("h", [max(-32767, min(32767, int(s * scale * 32767))) for s in samples])
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(pcm.tobytes())


def quantize_freq(hz: float, duration: float = DURATION_SEC) -> float:
    """Snap frequency to an exact integer number of cycles over duration for seamless looping."""
    cycles = max(1, round(hz * duration))
    return cycles / duration


def make_cathedral_drone() -> list[float]:
    # Warm D major 9th chord voiced spaciously across low/mid octaves
    # D2 (73.42), A2 (110.0), D3 (146.83), F#3 (185.0), A3 (220.0), E4 (329.63)
    partials = [
        (73.42, 0.42, 0.125, 0.0),
        (110.00, 0.32, 0.1875, 0.9),
        (146.83, 0.36, 0.0625, 1.8),
        (147.20, 0.16, 0.125, 2.7),  # subtle warm chorus detune
        (185.00, 0.18, 0.1875, 0.5),
        (220.00, 0.22, 0.125, 3.1),
        (293.66, 0.11, 0.25, 1.3),
        (329.63, 0.07, 0.1875, 4.2),
    ]
    q_partials = [
        (quantize_freq(f), amp, quantize_freq(lfo), phase)
        for f, amp, lfo, phase in partials
    ]
    out = [0.0] * NUM_SAMPLES
    two_pi = 2.0 * math.pi
    for i in range(NUM_SAMPLES):
        t = i / SAMPLE_RATE
        val = 0.0
        for f, amp, lfo, phase in q_partials:
            mod = 0.72 + 0.28 * math.sin(two_pi * lfo * t + phase)
            # Soft warm fundamental + faint 2nd harmonic
            val += amp * mod * (math.sin(two_pi * f * t) + 0.12 * math.sin(two_pi * 2.0 * f * t))
        out[i] = val
    return out


def make_still_waters() -> list[float]:
    # Velvet soft rainfall (3-pole low-pass filtered noise) + subtle warm D2/A2 water-bed resonance
    rng = random.Random(23)
    # Generate extra samples for seamless overlap crossfade
    xfade = int(SAMPLE_RATE * 2.0)
    total = NUM_SAMPLES + xfade
    raw = [0.0] * total
    b0 = b1 = b2 = 0.0
    lp1 = lp2 = 0.0
    for i in range(total):
        white = rng.uniform(-1.0, 1.0)
        # Pink-ish filter approximation
        b0 = 0.997 * b0 + white * 0.029
        b1 = 0.985 * b1 + white * 0.032
        b2 = 0.950 * b2 + white * 0.048
        pink = b0 + b1 + b2 + white * 0.015
        # Smooth warm low-pass (~900 Hz feel)
        lp1 = lp1 + 0.11 * (pink - lp1)
        lp2 = lp2 + 0.14 * (lp1 - lp2)
        raw[i] = lp2

    # Seamless equal-power loop crossfade
    out = [0.0] * NUM_SAMPLES
    two_pi = 2.0 * math.pi
    f_d2 = quantize_freq(73.42)
    f_a2 = quantize_freq(110.0)
    f_sw = quantize_freq(0.125)
    for i in range(NUM_SAMPLES):
        if i < xfade:
            u = i / xfade
            fade_in = math.sin(u * math.pi * 0.5)
            fade_out = math.cos(u * math.pi * 0.5)
            rain = raw[i] * fade_in + raw[NUM_SAMPLES + i] * fade_out
        else:
            rain = raw[i]
        t = i / SAMPLE_RATE
        swell = 0.85 + 0.15 * math.sin(two_pi * f_sw * t)
        bed = 0.09 * math.sin(two_pi * f_d2 * t) + 0.06 * math.sin(two_pi * f_a2 * t)
        out[i] = rain * 1.15 * swell + bed
    return out


def make_harp_stillness() -> list[float]:
    # Gentle, spacious plucked-harp D-pentatonic motif with long reverberant bloom
    # Notes: D3, A3, B3, D4, E4, F#4, A4
    notes = [
        (0.0, 146.83, 0.38),
        (1.6, 220.00, 0.30),
        (3.2, 293.66, 0.28),
        (5.2, 369.99, 0.22),
        (7.4, 329.63, 0.24),
        (9.2, 220.00, 0.28),
        (11.0, 246.94, 0.24),
        (13.2, 293.66, 0.26),
    ]
    out = [0.0] * NUM_SAMPLES
    two_pi = 2.0 * math.pi
    f_pad1 = quantize_freq(73.42)
    f_pad2 = quantize_freq(146.83)

    for i in range(NUM_SAMPLES):
        t = i / SAMPLE_RATE
        # Subtle warm bed beneath plucked notes
        val = 0.16 * math.sin(two_pi * f_pad1 * t) + 0.12 * math.sin(two_pi * f_pad2 * t)
        for start, freq, amp in notes:
            # Wrap-around distance so note tails carry smoothly across the 16s loop boundary!
            dt = (t - start) % DURATION_SEC
            if dt < 6.5:
                attack = min(1.0, dt / 0.06)
                decay = math.exp(-dt * 0.62)
                env = attack * decay
                # Soft harp tone: warm fundamental + faint decaying 2nd & 3rd harmonics
                tone = (
                    math.sin(two_pi * freq * dt)
                    + 0.22 * math.exp(-dt * 1.4) * math.sin(two_pi * 2.0 * freq * dt)
                    + 0.06 * math.exp(-dt * 2.5) * math.sin(two_pi * 3.0 * freq * dt)
                )
                val += amp * env * tone
        out[i] = val
    return out


def main():
    tracks = [
        ("cathedral_drone.wav", make_cathedral_drone()),
        ("still_waters.wav", make_still_waters()),
        ("harp_stillness.wav", make_harp_stillness()),
    ]
    for filename, samples in tracks:
        path = OUT_DIR / filename
        write_wav(path, samples)
        print(f"Wrote {path.name} ({path.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
