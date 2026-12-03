#!/usr/bin/env python3
"""Write a small synthetic timing-deviation bar chart as PNG (stdlib only).

Illustrative data — not measured on Zybo hardware.
"""

from __future__ import annotations

import struct
import zlib
from pathlib import Path

# Synthetic deviation from nominal period (microseconds), five job indices
DEVIATIONS_US = [12.0, -8.0, 25.0, -3.0, 18.0]
WIDTH, HEIGHT = 520, 320
MARGIN = 48


def _chunk(tag: bytes, data: bytes) -> bytes:
    crc = zlib.crc32(tag + data) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)


def write_png(path: Path, width: int, height: int, pixels: bytes) -> None:
    raw = b"".join(b"\x00" + pixels[y * width * 3 : (y + 1) * width * 3] for y in range(height))
    compressed = zlib.compress(raw, 9)
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n"
    png += _chunk(b"IHDR", ihdr)
    png += _chunk(b"IDAT", compressed)
    png += _chunk(b"IEND", b"")
    path.write_bytes(png)


def fill_rgb(
    buf: bytearray,
    width: int,
    height: int,
    x0: int,
    y0: int,
    x1: int,
    y1: int,
    rgb: tuple[int, int, int],
) -> None:
    for y in range(max(0, y0), min(height, y1)):
        for x in range(max(0, x0), min(width, x1)):
            i = (y * width + x) * 3
            buf[i : i + 3] = bytes(rgb)


def main() -> None:
    out = Path(__file__).resolve().parent / "timing_deviation_synthetic.png"
    buf = bytearray([255, 255, 255] * (WIDTH * HEIGHT))

    # Plot area
    x_left, x_right = MARGIN, WIDTH - MARGIN
    y_top, y_bottom = MARGIN, HEIGHT - MARGIN
    fill_rgb(buf, WIDTH, HEIGHT, x_left, y_top, x_right, y_bottom, (250, 252, 255))
    fill_rgb(buf, WIDTH, HEIGHT, x_left, y_bottom - 1, x_right, y_bottom + 1, (60, 72, 88))
    fill_rgb(buf, WIDTH, HEIGHT, x_left - 1, y_top, x_left + 1, y_bottom, (60, 72, 88))

    mid_y = (y_top + y_bottom) // 2
    fill_rgb(buf, WIDTH, HEIGHT, x_left, mid_y, x_right, mid_y + 1, (180, 190, 200))

    n = len(DEVIATIONS_US)
    max_abs = max(abs(v) for v in DEVIATIONS_US) or 1.0
    bar_w = (x_right - x_left) // (n * 2)
    plot_h = (y_bottom - y_top) // 2 - 12

    for i, dev in enumerate(DEVIATIONS_US):
        cx = x_left + (2 * i + 1) * bar_w
        h = int(plot_h * (abs(dev) / max_abs))
        color = (29, 78, 137) if dev >= 0 else (176, 74, 74)
        if dev >= 0:
            fill_rgb(buf, WIDTH, HEIGHT, cx, mid_y - h, cx + bar_w, mid_y, color)
        else:
            fill_rgb(buf, WIDTH, HEIGHT, cx, mid_y, cx + bar_w, mid_y + h, color)

    write_png(out, WIDTH, HEIGHT, bytes(buf))
    print(f"Wrote {out} ({out.stat().st_size} bytes)")


if __name__ == "__main__":
    main()