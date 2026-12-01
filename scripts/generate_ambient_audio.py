#!/usr/bin/env python3
"""
Synthesize three warm, clearly audible, seamless-looping contemplative ambient
soundscapes into assets/audio/ (44.1 kHz 16-bit PCM WAV, phone-speaker friendly).

Tracks:
  1. cathedral_drone.wav  - Warm D-major 9th choir/organ pad with mid-range bloom
  2. still_waters.wav     - Soft silk rainfall shimmer + warm harmonic bed
  3. harp_stillness.wav   - Clear resonant D-pentatonic plucked harp arpeggio
"""

import array
import math
import random
import wave
from pathlib import Path

OUT_DIR = Path(__file__).resolve().parent.parent / "assets" / "audio"
OUT_DIR.mkdir(parents=True, exist_ok=True)

SAMPLE_RATE = 44100
DURATION_SEC = 12.0  # Integer cycles ensure 100% seamless zero-click loop
NUM_SAMPLES = int(SAMPLE_RATE * DURATION_SEC)


def write_wav(path: Path, samples: list[float], sample_rate: int = SAMPLE_RATE):
    peak = max((abs(s) for s in samples), default=1.0) or 1.0
    # Normalize cleanly to -1.5 dBFS peak (~ -11 dBFS RMS) so mobile speakers reproduce clearly
    scale = 0.84 / peak
    pcm = array.array(
        "h", [max(-32767, min(32767, int(s * scale * 32767))) for s in samples]
    )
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
    # Rich D-major 9th choral/organ voicing with strong mid-range presence for phone speakers
    # D3 (146.8), A3 (220.0), D4 (293.7), F#4 (370.0), A4 (440.0), D5 (587.3), E5 (659.3)
    partials = [
        (146.83, 0.28, 0.167, 0.0),
        (220.00, 0.30, 0.250, 0.9),
        (293.66, 0.42, 0.083, 1.8),
        (294.25, 0.20, 0.167, 2.7),  # subtle warm chorus detune
        (369.99, 0.34, 0.250, 0.5),
        (440.00, 0.30, 0.167, 3.1),
        (587.33, 0.18, 0.333, 1.3),
        (659.25, 0.11, 0.250, 4.2),
        (880.00, 0.06, 0.167, 2.1),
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
            mod = 0.74 + 0.26 * math.sin(two_pi * lfo * t + phase)
            val += amp * mod * (
                math.sin(two_pi * f * t)
                + 0.18 * math.sin(two_pi * 2.0 * f * t)
                + 0.05 * math.sin(two_pi * 3.0 * f * t)
            )
        out[i] = val
    return out


def make_still_waters() -> list[float]:
    # Gentle silk rainfall with mid-band presence (400–2500 Hz) + soothing D3/A3/F#4 shimmer
    rng = random.Random(23)
    xfade = int(SAMPLE_RATE * 1.5)
    total = NUM_SAMPLES + xfade
    raw = [0.0] * total
    b0 = b1 = b2 = 0.0
    lp1 = lp2 = 0.0
    hp = 0.0
    prev_lp = 0.0
    for i in range(total):
        white = rng.uniform(-1.0, 1.0)
        b0 = 0.996 * b0 + white * 0.032
        b1 = 0.982 * b1 + white * 0.042
        b2 = 0.940 * b2 + white * 0.060
        pink = b0 + b1 + b2 + white * 0.035
        # Smooth low-pass around ~2.2 kHz
        lp1 = lp1 + 0.24 * (pink - lp1)
        lp2 = lp2 + 0.28 * (lp1 - lp2)
        # Gentle high-pass around ~240 Hz so phone speakers stay crisp without rumble
        hp = 0.965 * (hp + lp2 - prev_lp)
        prev_lp = lp2
        raw[i] = hp

    out = [0.0] * NUM_SAMPLES
    two_pi = 2.0 * math.pi
    f_d3 = quantize_freq(146.83)
    f_a3 = quantize_freq(220.00)
    f_d4 = quantize_freq(293.66)
    f_fs4 = quantize_freq(369.99)
    f_sw = quantize_freq(0.167)
    for i in range(NUM_SAMPLES):
        if i < xfade:
            u = i / xfade
            fade_in = math.sin(u * math.pi * 0.5)
            fade_out = math.cos(u * math.pi * 0.5)
            rain = raw[i] * fade_in + raw[NUM_SAMPLES + i] * fade_out
        else:
            rain = raw[i]
        t = i / SAMPLE_RATE
        swell = 0.84 + 0.16 * math.sin(two_pi * f_sw * t)
        bed = (
            0.09 * math.sin(two_pi * f_d3 * t)
            + 0.09 * math.sin(two_pi * f_a3 * t)
            + 0.08 * math.sin(two_pi * f_d4 * t)
            + 0.05 * math.sin(two_pi * f_fs4 * t)
        )
        out[i] = rain * 1.45 * swell + bed
    return out


def make_harp_stillness() -> list[float]:
    # Luminous D-pentatonic contemplative harp arpeggio in phone-friendly D4–A5 register
    notes = [
        (0.0, 293.66, 0.44),   # D4
        (1.2, 440.00, 0.36),   # A4
        (2.4, 587.33, 0.34),   # D5
        (3.8, 739.99, 0.28),   # F#5
        (5.4, 659.25, 0.30),   # E5
        (6.8, 440.00, 0.34),   # A4
        (8.2, 493.88, 0.30),   # B4
        (9.6, 587.33, 0.32),   # D5
        (10.8, 369.99, 0.34),  # F#4
    ]
    out = [0.0] * NUM_SAMPLES
    two_pi = 2.0 * math.pi
    f_pad1 = quantize_freq(220.00)
    f_pad2 = quantize_freq(293.66)

    for i in range(NUM_SAMPLES):
        t = i / SAMPLE_RATE
        val = 0.14 * math.sin(two_pi * f_pad1 * t) + 0.12 * math.sin(two_pi * f_pad2 * t)
        for start, freq, amp in notes:
            dt = (t - start) % DURATION_SEC
            if dt < 5.5:
                attack = min(1.0, dt / 0.025)
                decay = math.exp(-dt * 0.72)
                env = attack * decay
                # Natural harp harmonic spectrum
                tone = (
                    math.sin(two_pi * freq * dt)
                    + 0.35 * math.exp(-dt * 1.5) * math.sin(two_pi * 2.0 * freq * dt)
                    + 0.14 * math.exp(-dt * 2.6) * math.sin(two_pi * 3.0 * freq * dt)
                    + 0.05 * math.exp(-dt * 4.0) * math.sin(two_pi * 4.0 * freq * dt)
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
