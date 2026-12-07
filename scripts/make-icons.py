#!/usr/bin/env python3
"""Draw original Battle Plan icons. No third-party art."""
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)


def write_png(path, w, h, px):
    raw = bytearray()
    for y in range(h):
        raw.append(0)
        for x in range(w):
            raw.extend(px(x, y))
    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(raw), 9))
    png += chunk(b"IEND", b"")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(png)


def inside_hex(x, y, cx, cy, r):
    dx = abs(x - cx) / r
    dy = abs(y - cy) / r
    return dy <= 0.96 and dx * 0.866 + dy * 0.5 <= 0.96


def near_seg(px, py, ax, ay, bx, by, width):
    abx, aby = bx - ax, by - ay
    denom = abx * abx + aby * aby
    if denom <= 1e-8:
        return False
    t = max(0, min(1, ((px - ax) * abx + (py - ay) * aby) / denom))
    dx, dy = px - (ax + abx * t), py - (ay + aby * t)
    return dx * dx + dy * dy <= width * width


def icon(maskable=False):
    def px(x, y, w=512, h=512):
        cx, cy = w / 2, h / 2
        r = w * (0.34 if maskable else 0.44)
        nx = (x - cx) / r
        ny = (y - cy) / r
        if not inside_hex(x, y, cx, cy, r):
            return (231, 244, 255, 255) if maskable else (0, 0, 0, 0)
        if not inside_hex(x, y, cx, cy, r * 0.74):
            return (28, 126, 240, 255)
        # Three chevrons, each two strokes.
        for oy in (-0.22, 0.0, 0.22):
            if near_seg(nx, ny, -0.28, oy + 0.1, 0.02, oy - 0.08, 0.055) or near_seg(
                nx, ny, 0.02, oy - 0.08, 0.32, oy + 0.1, 0.055
            ):
                return (28, 126, 240, 255)
        return (231, 244, 255, 255)

    return px


def main():
    def sized(maskable, w):
        src = icon(maskable)

        def px(x, y):
            return src(x, y, w, w)

        return px

    write_png(ROOT / "assets/icon-512.png", 512, 512, sized(False, 512))
    write_png(ROOT / "assets/icon-maskable-512.png", 512, 512, sized(True, 512))
    write_png(ROOT / "assets/icon-192.png", 192, 192, sized(False, 192))
    write_png(ROOT / "favicon-32.png", 32, 32, sized(False, 32))


if __name__ == "__main__":
    main()
