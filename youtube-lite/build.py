"""Build YouTube Lite webOS IPK with a crisp flat transparent icon."""

import gzip
import io
import json
import math
from pathlib import Path
import struct
import tarfile
import zlib


ROOT = Path(__file__).resolve().parent
APP = ROOT / "app"
SERVICE = ROOT / "service"


def make_flat_ytlite_icon(size):
    """Minimalist flat white play-in-rounded-outline + fast spark on 100% transparent RGBA background."""
    def chunk(kind, data):
        crc = zlib.crc32(kind + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", crc)

    def sd_rounded_box(px, py, bx, by, r):
        qx = abs(px) - bx + r
        qy = abs(py) - by + r
        return math.hypot(max(qx, 0.0), max(qy, 0.0)) + min(max(qx, qy), 0.0) - r

    def in_triangle(px, py, x1, y1, x2, y2, x3, y3):
        d1 = (px - x2) * (y1 - y2) - (x1 - x2) * (py - y2)
        d2 = (px - x3) * (y2 - y3) - (x2 - x3) * (py - y3)
        d3 = (px - x1) * (y3 - y1) - (x3 - x1) * (py - y1)
        has_neg = (d1 < 0) or (d2 < 0) or (d3 < 0)
        has_pos = (d1 > 0) or (d2 > 0) or (d3 > 0)
        return not (has_neg and has_pos)

    def sample_alpha(u, v):
        # Clean flat white rounded play-frame outline + solid crisp play triangle
        d_outer = sd_rounded_box(u - 0.50, v - 0.50, 0.36, 0.25, 0.115)
        d_inner = sd_rounded_box(u - 0.50, v - 0.50, 0.30, 0.19, 0.075)
        ring = (d_outer <= 0.0) and (d_inner > 0.0)
        play = in_triangle(u, v, 0.43, 0.39, 0.43, 0.61, 0.62, 0.50)
        return 1.0 if (ring or play) else 0.0

    ss = 4
    inv_ss2 = 1.0 / (ss * ss)
    rows = bytearray()
    for y in range(size):
        rows.append(0)
        for x in range(size):
            acc = 0.0
            for sy in range(ss):
                v = (y + (sy + 0.5) / ss) / size
                for sx in range(ss):
                    u = (x + (sx + 0.5) / ss) / size
                    acc += sample_alpha(u, v)
            alpha = int(acc * inv_ss2 * 255.0 + 0.5)
            rows.extend((255, 255, 255, alpha))

    header = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", header)
        + chunk(b"IDAT", zlib.compress(bytes(rows), 9))
        + chunk(b"IEND", b"")
    )


def tar_gzip(files):
    buffer = io.BytesIO()
    with tarfile.open(fileobj=buffer, mode="w", format=tarfile.USTAR_FORMAT) as tar:
        parents = set()
        for name, content in files.items():
            for parent in reversed(Path(name).parents):
                label = parent.as_posix()
                if label != "." and label not in parents:
                    item = tarfile.TarInfo(label)
                    item.type = tarfile.DIRTYPE
                    item.mode = 0o755
                    tar.addfile(item)
                    parents.add(label)
            item = tarfile.TarInfo(name)
            item.size = len(content)
            item.mode = 0o644
            tar.addfile(item, io.BytesIO(content))
    return gzip.compress(buffer.getvalue(), mtime=0)


def write_ar(path, files):
    with path.open("wb") as archive:
        archive.write(b"!<arch>\n")
        for name, content in files.items():
            header = f"{name + '/':16}{0:<12}{0:<6}{0:<6}{'100644':8}{len(content):<10}`\n"
            archive.write(header.encode("ascii"))
            archive.write(content)
            if len(content) % 2:
                archive.write(b"\n")


def main():
    app_manifest = json.loads((APP / "appinfo.json").read_text(encoding="utf-8"))
    svc_manifest = json.loads((SERVICE / "services.json").read_text(encoding="utf-8"))
    app_id = app_manifest["id"]
    version = app_manifest["version"]
    svc_id = svc_manifest["id"]

    control = (
        f"Package: {app_id}\n"
        f"Version: {version}\n"
        "Section: misc\n"
        "Priority: optional\n"
        "Architecture: all\n"
        "webOS-Package-Format-Version: 2\n"
        "Description: Super-Lite Ad-Free YouTube + SponsorBlock for LG webOS 2.2\n"
    )

    app_prefix = f"usr/palm/applications/{app_id}"
    svc_prefix = f"usr/palm/services/{svc_id}"

    files = {}
    for path in sorted(APP.iterdir()):
        if path.is_file():
            files[f"{app_prefix}/{path.name}"] = path.read_bytes()
    files[f"{app_prefix}/{app_manifest['icon']}"] = make_flat_ytlite_icon(80)
    files[f"{app_prefix}/{app_manifest['largeIcon']}"] = make_flat_ytlite_icon(130)

    for path in sorted(SERVICE.iterdir()):
        if path.is_file():
            files[f"{svc_prefix}/{path.name}"] = path.read_bytes()

    package = {
        "id": app_id,
        "version": version,
        "app": app_id,
        "services": [svc_id],
    }
    files[f"usr/palm/packages/{app_id}/packageinfo.json"] = json.dumps(package, indent=2).encode("utf-8")

    output = ROOT / f"{app_id}_{version}_all.ipk"
    write_ar(output, {
        "debian-binary": b"2.0\n",
        "control.tar.gz": tar_gzip({"control": control.encode("utf-8")}),
        "data.tar.gz": tar_gzip(files),
    })
    print(output)


if __name__ == "__main__":
    main()
