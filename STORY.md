# SoundLeak — the 60-second story

> Demo-facing notes for presenting this. Fill the `__` blanks with real numbers from your
> own over-the-air run (see "Numbers to capture" at the bottom) — don't guess them.

**Measured so far (laptop speaker → same-laptop mic, audible-fast, 2026-12-29):** a 616-byte
synthetic `config.json` crossed the air **byte-for-byte (SHA-256 MATCH, 0 missed chunks)** in
**46.5 s** at **13.25 B/s**. Next milestone: repeat laptop → *phone* for the real "leak to a
personal device" story.

## The one line (say it first and last)

> **Data-loss tooling watches the network, USB, email and cloud — not the speaker. Here's a
> secret leaving a laptop through sound alone, proven byte-for-byte.**

## First 10 seconds (what the room sees before any explanation)

The phone screen flips to **`MATCH ✓ byte-for-byte`** and shows the decoded secret — while the
laptop was never on the network, never paired, never plugged into anything. *Then* you explain how.

## The three reasons it lands

1. **It's a real channel, not a slide.** No network, no USB, no Bluetooth pairing, no file
   transfer — just air. Nothing a typical DLP/EDR stack is watching.
2. **It's honest.** A SHA-256 checksum is the judge, not us. The result is "perfect or clearly
   failed," so there's nothing to fake.
3. **Low bandwidth still matters.** You won't exfiltrate a database this way. You *will* move an
   API key, a token, or a config file — small, high-value secrets. That's the point.

## What it is / isn't

- **Is:** an awareness demo on your own two devices with fabricated payloads.
- **Isn't:** an attack tool. No stealth, no persistence, no auto-trigger, no targeting of any real
  product or network, and it never touches real data.

## So what — mitigations (the "awareness" payoff)

- **Audio-device policy on sensitive machines** — disable or restrict speaker/line-out where it isn't needed.
- **Physical / situational controls** — the channel is short-range and audible (or near-ultrasonic);
  it dies across walls and over distance. Sensitive work in a controlled room is a real defence.
- **Ultrasonic monitoring** — the near-ultrasonic variants are inaudible to people but detectable by
  a mic that's listening for them.
- **Treat "air-gapped" as a claim to test, not assume** — this is a vivid reminder that an isolated
  machine still has outputs.

## The hard questions (have the honest answer ready)

- **"What does this give an attacker that normal exfil doesn't?"** A path when the normal ones are
  closed/monitored — at the cost of speed. It's a last-resort, small-payload channel.
- **"How fast / how far?"** Slow (~8–16 bytes/sec class) and short-range. Fill in your measured
  numbers. Slowness is part of the honest story.
- **"Could malware really do this silently?"** The audible protocols are obviously not silent; the
  near-ultrasonic ones are quieter but need the right speaker/mic and short range. This demo makes
  no claim of stealth — that's deliberately out of scope.

## The ask (what the room decides afterwards)

> Is **audio-device policy on sensitive machines** worth adopting? This demo is the evidence for
> that conversation.

## Numbers to capture (from your real run, to fill the blanks above)

- Payload + size (e.g. `config.json`, 616 B).
- Protocol used (audible fast / near-ultrasonic).
- Distance (10 cm / across the desk / 1 m).
- **Time to transmit** and **effective bytes/sec** (both shown on the receiver when it completes).
- Checksum verdict (MATCH / CORRUPT) and any missed chunks.

The receiver offers a **`download run.json`** button after each decode — keep those as your proof.
