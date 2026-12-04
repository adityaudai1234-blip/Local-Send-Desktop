#!/usr/bin/env python3
"""
Deterministic, zero-dependency BeamDrop application icon generator.
Generates antialiased RGBA PNGs (32, 64, 128, 256, 512), tray-icon.png,
multi-resolution Windows icon.ico, and macOS icon.icns from SDF primitives.
"""

import math
import os
import shutil
import struct
import subprocess
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "src-tauri" / "icons"
SOURCE_ICON = ROOT / "public" / "assets" / "aistudio" / "Icon_Wifi_3b0d4cd9.png"


def write_png(path: Path, width: int, height: int, rgba_bytes: bytes) -> bytes:
    def chunk(tag: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    raw_rows = bytearray()
    stride = width * 4
    for y in range(height):
        raw_rows.append(0)  # Filter type 0 (None)
        raw_rows.extend(rgba_bytes[y * stride : (y + 1) * stride])

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw_rows), level=9)
    png_data = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", idat)
        + chunk(b"IEND", b"")
    )
    path.write_bytes(png_data)
    return png_data


def clamp(v: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return lo if v < lo else (hi if v > hi else v)


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    t = clamp((x - edge0) / (edge1 - edge0))
    return t * t * (3.0 - 2.0 * t)


def sd_rounded_box(px: float, py: float, cx: float, cy: float, hx: float, hy: float, r: float) -> float:
    qx = abs(px - cx) - (hx - r)
    qy = abs(py - cy) - (hy - r)
    ax = max(qx, 0.0)
    ay = max(qy, 0.0)
    return math.hypot(ax, ay) + min(max(qx, qy), 0.0) - r


def sd_segment(px: float, py: float, ax: float, ay: float, bx: float, by: float) -> float:
    pax, pay = px - ax, py - ay
    bax, bay = bx - ax, by - ay
    denom = bax * bax + bay * bay
    h = clamp((pax * bax + pay * bay) / denom) if denom > 0 else 0.0
    dx = pax - bax * h
    dy = pay - bay * h
    return math.hypot(dx, dy)


def blend(dst: tuple[float, float, float, float], src: tuple[float, float, float, float]) -> tuple[float, float, float, float]:
    sr, sg, sb, sa = src
    dr, dg, db, da = dst
    out_a = sa + da * (1.0 - sa)
    if out_a <= 1e-6:
        return (0.0, 0.0, 0.0, 0.0)
    out_r = (sr * sa + dr * da * (1.0 - sa)) / out_a
    out_g = (sg * sa + dg * da * (1.0 - sa)) / out_a
    out_b = (sb * sa + db * da * (1.0 - sa)) / out_a
    return (out_r, out_g, out_b, out_a)


def lerp_color(c1: tuple[float, float, float], c2: tuple[float, float, float], t: float) -> tuple[float, float, float]:
    t = clamp(t)
    return (
        c1[0] + (c2[0] - c1[0]) * t,
        c1[1] + (c2[1] - c1[1]) * t,
        c1[2] + (c2[2] - c1[2]) * t,
    )


def render_app_icon(size: int) -> bytes:
    """Render high-craft BeamDrop squircle + dual peer beams icon in normalized [0..1] space."""
    aa = 1.2 / float(size)
    out = bytearray(size * size * 4)

    for py_i in range(size):
        y = (py_i + 0.5) / float(size)
        for px_i in range(size):
            x = (px_i + 0.5) / float(size)

            # Outer squircle backdrop (normalized padding 0.05)
            d_box = sd_rounded_box(x, y, 0.5, 0.5, 0.44, 0.44, 0.19)
            box_cov = 1.0 - smoothstep(-aa, aa, d_box)

            pixel = (0.0, 0.0, 0.0, 0.0)
            if box_cov > 0.001:
                grad_t = (x * 0.55 + y * 0.85) * 0.72
                bg_rgb = lerp_color((30.0, 41.0, 59.0), (9.0, 13.0, 22.0), grad_t)
                # Subtle radial cyan glow near center
                glow_d = math.hypot(x - 0.5, y - 0.5)
                glow_factor = max(0.0, 1.0 - glow_d / 0.52) ** 2 * 0.22
                bg_rgb = lerp_color(bg_rgb, (14.0, 165.0, 233.0), glow_factor)

                # Inner hairline border glow
                border_band = math.exp(-((abs(d_box + 0.014) / 0.011) ** 2)) * 0.42
                border_rgb = lerp_color((56.0, 189.0, 248.0), (6.0, 182.0, 212.0), (x + y) * 0.5)
                bg_rgb = lerp_color(bg_rgb, border_rgb, border_band)
                pixel = (bg_rgb[0], bg_rgb[1], bg_rgb[2], box_cov)

                # Upper beam pointing right (two strokes forming an arrow shaft + chevron head)
                d_up_shaft = sd_segment(x, y, 0.25, 0.37, 0.72, 0.37) - 0.052
                d_up_head1 = sd_segment(x, y, 0.56, 0.22, 0.73, 0.37) - 0.052
                d_up_head2 = sd_segment(x, y, 0.56, 0.48, 0.73, 0.37) - 0.044
                d_up = min(d_up_shaft, d_up_head1, d_up_head2)
                up_cov = (1.0 - smoothstep(-aa, aa, d_up)) * box_cov
                if up_cov > 0.001:
                    c_up = lerp_color((103.0, 232.0, 249.0), (2.0, 132.0, 199.0), clamp((x - 0.22) / 0.55))
                    pixel = blend(pixel, (c_up[0], c_up[1], c_up[2], up_cov))

                # Lower beam pointing left
                d_dn_shaft = sd_segment(x, y, 0.28, 0.63, 0.75, 0.63) - 0.052
                d_dn_head1 = sd_segment(x, y, 0.44, 0.78, 0.27, 0.63) - 0.052
                d_dn_head2 = sd_segment(x, y, 0.44, 0.52, 0.27, 0.63) - 0.044
                d_dn = min(d_dn_shaft, d_dn_head1, d_dn_head2)
                dn_cov = (1.0 - smoothstep(-aa, aa, d_dn)) * box_cov
                if dn_cov > 0.001:
                    c_dn = lerp_color((14.0, 165.0, 233.0), (34.0, 211.0, 238.0), clamp((x - 0.22) / 0.55))
                    pixel = blend(pixel, (c_dn[0], c_dn[1], c_dn[2], dn_cov))

            idx = (py_i * size + px_i) * 4
            out[idx] = int(clamp(pixel[0], 0.0, 255.0))
            out[idx + 1] = int(clamp(pixel[1], 0.0, 255.0))
            out[idx + 2] = int(clamp(pixel[2], 0.0, 255.0))
            out[idx + 3] = int(clamp(pixel[3] * 255.0, 0.0, 255.0))

    return bytes(out)


def render_tray_icon(size: int = 32) -> bytes:
    """High-contrast transparent-background icon for light and dark OS taskbars."""
    aa = 1.3 / float(size)
    out = bytearray(size * size * 4)

    for py_i in range(size):
        y = (py_i + 0.5) / float(size)
        for px_i in range(size):
            x = (px_i + 0.5) / float(size)

            d_up = min(
                sd_segment(x, y, 0.16, 0.34, 0.80, 0.34) - 0.075,
                sd_segment(x, y, 0.58, 0.14, 0.81, 0.34) - 0.075,
            )
            d_dn = min(
                sd_segment(x, y, 0.20, 0.66, 0.84, 0.66) - 0.075,
                sd_segment(x, y, 0.42, 0.86, 0.19, 0.66) - 0.075,
            )
            cov = max(1.0 - smoothstep(-aa, aa, d_up), 1.0 - smoothstep(-aa, aa, d_dn))
            rgb = lerp_color((56.0, 189.0, 248.0), (14.0, 165.0, 233.0), y)
            idx = (py_i * size + px_i) * 4
            out[idx] = int(rgb[0])
            out[idx + 1] = int(rgb[1])
            out[idx + 2] = int(rgb[2])
            out[idx + 3] = int(clamp(cov * 255.0, 0.0, 255.0))

    return bytes(out)


def build_ico(entries: list[tuple[int, bytes]], path: Path) -> None:
    """Write Windows ICO embedding PNG payloads (supported natively since Windows Vista)."""
    count = len(entries)
    header = struct.pack("<HHH", 0, 1, count)
    offset = 6 + 16 * count
    dir_entries = bytearray()
    payloads = bytearray()

    for size, png_data in entries:
        dim = 0 if size >= 256 else size
        dir_entries.extend(
            struct.pack("<BBBBHHII", dim, dim, 0, 0, 1, 32, len(png_data), offset)
        )
        payloads.extend(png_data)
        offset += len(png_data)

    path.write_bytes(header + bytes(dir_entries) + bytes(payloads))


def build_icns(chunks: list[tuple[bytes, bytes]], path: Path) -> None:
    """Write Apple ICNS container with PNG-compressed icon types (macOS 10.7+)."""
    body = bytearray()
    for ostype, png_data in chunks:
        assert len(ostype) == 4
        body.extend(ostype)
        body.extend(struct.pack(">I", 8 + len(png_data)))
        body.extend(png_data)
    total_len = 8 + len(body)
    path.write_bytes(b"icns" + struct.pack(">I", total_len) + bytes(body))


def render_from_source(source: Path, size: int) -> bytes:
    """Resize the canonical app icon to an antialiased 32-bit RGBA PNG with subtle rounded corners."""
    tmp_out = OUT_DIR / f".tmp_{size}.png"
    convert_bin = shutil.which("convert") or shutil.which("magick")
    if convert_bin:
        radius = max(4, round(size * 0.14))
        mask_expr = f"roundrectangle 0,0 {size - 1},{size - 1} {radius},{radius}"
        cmd = [
            convert_bin,
            str(source),
            "-colorspace",
            "sRGB",
            "-alpha",
            "set",
            "-filter",
            "Lanczos",
            "-resize",
            f"{size}x{size}^",
            "-gravity",
            "center",
            "-extent",
            f"{size}x{size}",
            "(",
            "-size",
            f"{size}x{size}",
            "xc:none",
            "-fill",
            "white",
            "-draw",
            mask_expr,
            ")",
            "-compose",
            "DstIn",
            "-composite",
            f"PNG32:{tmp_out}",
        ]
        subprocess.run(cmd, check=True)
        data = tmp_out.read_bytes()
        tmp_out.unlink(missing_ok=True)
        return data

    ffmpeg_bin = shutil.which("ffmpeg")
    if ffmpeg_bin:
        cmd = [
            ffmpeg_bin,
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(source),
            "-vf",
            f"scale={size}:{size}:flags=lanczos,format=rgba",
            str(tmp_out),
        ]
        subprocess.run(cmd, check=True)
        data = tmp_out.read_bytes()
        tmp_out.unlink(missing_ok=True)
        return data

    raise RuntimeError("Neither ImageMagick (convert/magick) nor ffmpeg is installed to convert source icon.")


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    sizes = [16, 24, 32, 48, 64, 128, 256, 512]
    png_map: dict[int, bytes] = {}
    use_source = SOURCE_ICON.exists() and (
        shutil.which("convert") or shutil.which("magick") or shutil.which("ffmpeg")
    )

    for sz in sizes:
        tmp_path = OUT_DIR / f"{sz}x{sz}.png"
        if use_source:
            png_data = render_from_source(SOURCE_ICON, sz)
            tmp_path.write_bytes(png_data)
        else:
            rgba = render_app_icon(sz)
            png_data = write_png(tmp_path, sz, sz, rgba)
        png_map[sz] = png_data

    # Tauri expected canonical filenames
    (OUT_DIR / "128x128@2x.png").write_bytes(png_map[256])
    (OUT_DIR / "icon.png").write_bytes(png_map[512])

    # Remove auxiliary PNGs not referenced by bundle while keeping standard sizes
    for extra in [16, 24, 48]:
        extra_path = OUT_DIR / f"{extra}x{extra}.png"
        if extra_path.exists():
            extra_path.unlink()

    # Dedicated tray icon
    if use_source:
        (OUT_DIR / "tray-icon.png").write_bytes(png_map[32])
    else:
        write_png(OUT_DIR / "tray-icon.png", 32, 32, render_tray_icon(32))

    # Windows multi-resolution ICO
    ico_entries = [(sz, png_map[sz]) for sz in [16, 24, 32, 48, 64, 128, 256]]
    build_ico(ico_entries, OUT_DIR / "icon.ico")

    # macOS multi-resolution ICNS
    icns_chunks = [
        (b"icp4", png_map[16]),
        (b"icp5", png_map[32]),
        (b"ic11", png_map[32]),   # 16x16@2x
        (b"icp6", png_map[64]),
        (b"ic12", png_map[64]),   # 32x32@2x
        (b"ic07", png_map[128]),
        (b"ic08", png_map[256]),
        (b"ic13", png_map[256]),  # 128x128@2x
        (b"ic09", png_map[512]),
        (b"ic14", png_map[512]),  # 256x256@2x
    ]
    build_icns(icns_chunks, OUT_DIR / "icon.icns")

    print("Generated icons in", OUT_DIR, "from", SOURCE_ICON if use_source else "procedural SDF")
    for f in sorted(OUT_DIR.iterdir()):
        print(f"  {f.name}: {f.stat().st_size} bytes")


if __name__ == "__main__":
    main()
