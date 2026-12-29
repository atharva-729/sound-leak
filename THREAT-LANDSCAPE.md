# Acoustic exfiltration: the threat landscape

*Background research for the SoundLeak demo. Defensive/educational — it maps what is
already published so a security conversation can be grounded in real numbers, not
hand-waving. Synthetic data and own devices only; nothing here is operational guidance.*

---

## The one point

> **Banning network connections — or even banning phones — does not close the acoustic
> channel.** Any device with a speaker can emit data as sound, and any device with a
> microphone can receive it. "Air-gapped" and "no electronics" are weaker guarantees
> than they look.

SoundLeak is a *visible, byte-exact* instance of a channel that the security-research
community has demonstrated for over a decade. The value of the demo is not novelty — it
is making a known-but-ignored risk concrete on everyday hardware, so a room can decide
whether it matters to them.

---

## 1. The academic baseline — acoustic air-gap channels

Published, peer-reviewed or arXiv-documented covert acoustic channels, ordered by speed.
Rates vary with distance, hardware and noise; these are the authors' headline figures.

| Channel | Emitter → receiver | Rate | Range | Notes |
|---|---|---|---|---|
| **MOSQUITO** (2018) | loudspeaker → loudspeaker-as-mic | **10–166 bit/s** | up to 8 m | Turns passive speakers/earbuds into mics; near-ultrasound. |
| **Covert Acoustical Mesh** (Hanspach & Goetz, 2013) | laptop speaker → laptop mic | **~20 bit/s** | up to **~19.7 m** | Near-ultrasound (~20 kHz); five-laptop relay mesh. |
| **Fansmitter** (2016) | CPU/chassis **fan noise** → phone mic | **~15 bit/min** (≈900 bit/hr); 3 bit/min at low freq | 0–8 m | No speaker needed at all. |
| **DiskFiltration** | HDD head-actuator noise → mic | low (bits/s) | ~2 m | Works on speakerless *and* some fanless machines. |
| **AiR-ViBeR** (2020) | chassis **vibration** → phone accelerometer | **~0.5 bit/s** | contact/near | Not sound at all — surface vibration; bypasses audio monitoring. |

**Where SoundLeak sits:** it uses the computer's **own loudspeaker** (the loudest, most
controllable emitter), so it lands at the *top* of this range, not the bottom:

| SoundLeak protocol | Effective rate | Equivalent |
|---|---|---|
| ULTRASOUND_FAST *(demoed, byte-perfect)* | ~13 B/s ≈ **106 bit/s** | comparable to MOSQUITO's loudspeaker mode |
| ULTRASOUND_FASTEST *(measured, reliability TBD over air)* | ~24 B/s ≈ **190 bit/s** | ~2× faster, fewer error-correction symbols |

**So-what in practical terms** (at ~106 bit/s ≈ 13 bytes/s):

| Secret | Size | Transfer time |
|---|---|---|
| A 32-char API key / password | ~32 B | **~3 s** |
| An AES-256 key (hex) | ~64 B | ~5 s |
| A TOTP seed / SSH private-key line | ~100 B | ~8 s |
| A 600 B config blob *(demoed)* | 616 B | ~46 s |

The channel is slow for bulk data — but **secrets are small**. Keys, passwords and seeds
are exactly what fits comfortably inside a minute of sound. That is the threat.

---

## 2. It is already in the wild — consumer "data over sound"

This is not only a lab technique. **Ultrasonic cross-device tracking (uXDT)** shipped in
real advertising SDKs:

- **SilverPush** embedded inaudible audio beacons in ads; a phone app listening in the
  background would hear the beacon from a TV or laptop and silently link the two devices
  to the same person — across an "air gap," using only sound.
- Researchers found **234 Android apps** carrying ultrasonic tracking beacons.
- The **US FTC** sent warning letters to 12 app developers (2016) over undisclosed
  microphone use for exactly this.

Takeaway for the deck: the *same physics* SoundLeak uses was deployed commercially to
move data between devices with no network link, at scale, without users noticing.

---

## 3. What sensitive environments actually restrict

The strictest published baseline is the US intelligence community's **SCIF** rules
(ICD 705 / ICS 705 and the IC Tech Specs). The relevant points:

- **"Portable Electronic Device" is defined by capability, not shape:** anything that can
  *store, record, or transmit* text, image, video or **audio**. Items with camera, video
  or **audio recording**, or cellular/Wi-Fi/Bluetooth, are "high-vulnerability."
- Cell phones historically had to be **off with the battery removed**; multi-function
  phones need separate approval.
- Non-cleared visitors typically **surrender all recording/electronic media** devices.

**The gap the demo exposes:**

- **"What counts as a recorder?"** The rules enumerate phones, cameras, laptops. But the
  acoustic *receiver* can be anything with a mic and a little storage — a fitness band, a
  "smart" pen, a hearing aid, a car key fob with voice, a child's toy. Policy enumerates
  *categories*; physics only needs a *microphone*.
- **Wearables are already slipping through.** Vendor and government security notices
  (incl. a 2025 DOE controlled-articles notice) call out smartwatches and wearables as a
  live concern — devices many screens were not written to catch.
- **Vibration bypasses audio monitoring entirely** (AiR-ViBeR): an accelerometer is not a
  "recorder" under most policies, yet it can receive a covert channel.

---

## 4. The defender's threat model (the insider + everyday devices)

Framed as a question for a security team to answer about *their own* facility:

1. **What emitter is already inside?** Any issued laptop, desktop, conference speaker,
   smart TV or desk phone has a speaker under software control. No new hardware needed.
2. **What receiver can pass the screen?** Not "a phone" — a microphone. Enumerate the
   wearables, medical devices (hearing aids, some implants), and "dumb-looking" gadgets
   your current policy does **not** confiscate.
3. **How much, how fast?** At the loudspeaker rates above (~100–190 bit/s), a cooperating
   insider needs **seconds per secret**: keys, passwords, seeds, small configs. Bulk
   documents are impractical acoustically — that asymmetry is itself a useful finding.
4. **Where is the human/technical check?** If nothing analyzes audio I/O, the channel is
   invisible to the existing stack.

This reframes "no phones" from a solution into *one control among several that are
missing*.

---

## 5. Honest limits (say these before you're asked)

- **Not novel.** Acoustic covert channels are well-documented (§1); SoundLeak's
  contribution is a clean, verifiable, open demonstration — not a new attack.
- **Short range, line-of-sight-ish.** Reliable at close range; degrades with distance,
  obstacles and noise. The audible/near-ultrasound band we use is *not silent to all ears*
  and *not through walls*.
- **Slow.** Minutes for kilobytes. A real bulk-exfil path (USB, network) is far faster
  where available — this matters when those are *closed or watched*.
- **Bluetooth kills it.** Lossy audio codecs destroy the modem signal; it needs the
  built-in speaker or a wired path. (A limitation, and a partial mitigation.)
- **No stealth claims.** SoundLeak makes no attempt at persistence, auto-triggering,
  targeting, or evading detection. Those are deliberately out of scope.

---

## 6. Countermeasures (the constructive close)

From the literature and standard practice:

- **Low-pass filter / cap audio output** on sensitive machines; disable or physically
  remove speakers and mics where feasible ("audio air-gapping").
- **Monitor audio I/O** — a host-based IDS watching for anomalous ultrasonic emission or
  capture (proposed by Hanspach & Goetz).
- **Policy by capability, not device class:** confiscate *any microphone*, and account
  for wearables, medical and novelty devices — the categories current rules miss.
- **Ultrasonic monitoring / jamming** and RF+acoustic sweeps in the most sensitive rooms.

---

## Sources

- MOSQUITO — *Covert Ultrasonic Transmissions between Two Air-Gapped Computers*: https://arxiv.org/pdf/1803.03422
- Hanspach & Goetz — *On Covert Acoustical Mesh Networks in Air*: https://arxiv.org/pdf/1406.1213 · coverage: https://www.scientificamerican.com/article/computers-can-be-hacked-using-high-frequency-sound/
- Fansmitter — *Acoustic Data Exfiltration from (Speakerless) Air-Gapped Computers*: https://arxiv.org/pdf/1606.05915 · coverage: https://www.securityweek.com/malware-can-steal-data-air-gapped-devices-fans/
- AiR-ViBeR — *Exfiltrating Data via Covert Surface Vibrations*: https://arxiv.org/pdf/2004.06195
- SilverPush / ultrasonic cross-device tracking: https://en.wikipedia.org/wiki/SilverPush · uXDT research (PoPETs 2017): https://www.petsymposium.org/popets/2017/popets-2017-0018.pdf · FTC action: https://epic.org/2016/03/ftc-issues-warning-on-cross-de.html
- SCIF / PED rules — IC Tech Specs for SCIF construction: https://www.dni.gov/files/NCSC/documents/Regulations/Technical-Specifications-SCIF-Construction.pdf · ICD 705 overview: https://en.wikipedia.org/wiki/Sensitive_compartmented_information_facility

*Rates and ranges are the cited authors' headline figures and vary with conditions;
verify against the primary PDFs before quoting a single number as definitive.*
