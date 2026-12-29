"""Generate SYNTHETIC test payloads for the SoundLeak demo.

Everything here is fabricated. Do not replace any of it with real data.
Writes three files to payloads/ :
  - api_keys.txt  : obviously-fake, clearly-labelled keys
  - config.json   : a small nonsense JSON object (~0.5-1 KB)
  - tiny.png      : a generated 16x16 smiley PNG (a few hundred bytes)

Run:  python make_payloads.py
"""

import json
import os
import struct

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "payloads")


def fake_api_keys() -> str:
    lines = [
        "# SYNTHETIC / FAKE KEYS - FOR THE SOUNDLEAK DEMO ONLY",
        "# None of these are real. Do not replace with real secrets.",
        "",
        "SK_FAKE_DEMO_0000_1111_2222_3333",
        "AK_FAKE_DEMO_abcdef0123456789abcdef01",
        "TOKEN_FAKE_DEMO_zzzz-yyyy-xxxx-wwww-vvvv",
        "DB_FAKE_DEMO_url=postgres://demo:notreal@localhost:5432/demo",
    ]
    return "\n".join(lines) + "\n"


def nonsense_config() -> dict:
    # ~0.5-1 KB of plausible-looking but meaningless settings.
    return {
        "_note": "SYNTHETIC config for the SoundLeak demo. Not real.",
        "service": "demo-widget",
        "version": "1.4.2",
        "region": "nowhere-1",
        "feature_flags": {
            "new_ui": True,
            "beta_sync": False,
            "turbo_mode": True,
            "retry_on_flap": True,
        },
        "limits": {"max_items": 500, "timeout_ms": 3000, "burst": 42},
        "endpoints": {
            "a": "https://example.invalid/a",
            "b": "https://example.invalid/b",
            "c": "https://example.invalid/c",
        },
        "owner": {"team": "demo", "contact": "demo@example.invalid"},
        "nonce": "demo-0000-1111-2222",
    }


def tiny_smiley_png(path: str) -> None:
    from PIL import Image

    size = 16
    bg = (28, 32, 48)
    fg = (255, 210, 64)
    img = Image.new("RGB", (size, size), bg)
    px = img.load()

    # a crude round face mask
    cx = cy = (size - 1) / 2
    r = 7.2
    for y in range(size):
        for x in range(size):
            if (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
                px[x, y] = fg
    # eyes
    for ex, ey in ((5, 6), (10, 6)):
        px[ex, ey] = bg
    # smile
    for sx in range(5, 11):
        px[sx, 10] = bg
    px[5, 9] = bg
    px[10, 9] = bg

    img.save(path, format="PNG", optimize=True)


def main() -> None:
    os.makedirs(OUT, exist_ok=True)

    with open(os.path.join(OUT, "api_keys.txt"), "w", encoding="utf-8") as f:
        f.write(fake_api_keys())

    with open(os.path.join(OUT, "config.json"), "w", encoding="utf-8") as f:
        json.dump(nonsense_config(), f, indent=2)
        f.write("\n")

    png_path = os.path.join(OUT, "tiny.png")
    tiny_smiley_png(png_path)

    for name in ("api_keys.txt", "config.json", "tiny.png"):
        p = os.path.join(OUT, name)
        print(f"  {name:14s} {os.path.getsize(p):5d} bytes")
    print(f"\nWrote synthetic payloads to {OUT}")


if __name__ == "__main__":
    main()
