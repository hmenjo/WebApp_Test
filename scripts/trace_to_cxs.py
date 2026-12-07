#!/usr/bin/env python3
"""Convert a CosmosX trace into a compact binary the web viewer can draw.

The text format is the one consumed by Vis/showtrace.py and Vis/showtrace_pv.py:
each track is a run of lines

    x  y  z  id  kinetic_energy  charge  path

separated by a blank line. Coordinates are whatever CosmosX wrote for the
Trace setting (metres in the usual FirstKiss 3-D trace).

Energy cuts use the first point of the track (birth energy, as in
showtrace_pv.py). Default bake floor is 10 MeV (0.01 GeV) for all species to
limit file size. Neutrons (id 6, charge 0), gamma (id 1), and neutrinos
(id 7, 8, 34) are kept when above the cut.

Example
    python3 scripts/trace_to_cxs.py \\
        cosmosX.old/Application/Example/FirstKiss/trace1 \\
        -o web/data/firstkiss.cxs
"""

from __future__ import annotations

import argparse
import json
import struct
import sys
from array import array
from pathlib import Path

MAGIC = b"CXS1"
VERSION = 1

# key, label, color. Order is the order written into the file.
SPECIES = (
    ("g", "ガンマ線 γ", "#4deeea"),
    ("e+", "陽電子 e+", "#ff3b3b"),
    ("e-", "電子 e−", "#ffe14a"),
    ("mu", "ミューオン μ", "#4da3ff"),
    ("piK", "π / K", "#3dde7a"),
    ("N", "核子（荷電）", "#ff4dff"),
    ("n", "中性子 n", "#9eb0c4"),
    ("A", "原子核", "#f4f4f4"),
    ("nu", "ニュートリノ ν", "#d4c4ff"),
)


def classify(pid: int, charge: int) -> str | None:
    if pid == 1:
        return "g"
    if pid == 2:
        return "e+" if charge > 0 else "e-"
    if pid == 3:
        return "mu"
    if pid in (4, 5):
        return "piK"
    if pid == 6:
        return "N" if charge != 0 else "n"
    if pid in (7, 8, 34):
        return "nu"
    if pid == 9:
        return "A"
    return None


def pass_energy(pid: int, ke: float, eth_em: float, eth_mu: float, eth_h: float) -> bool:
    if pid in (1, 2):
        return ke > eth_em
    if pid == 3:
        return ke > eth_mu
    if pid in (4, 5, 6):
        return ke > eth_h
    if pid in (7, 8, 34):
        return ke > eth_em
    if pid == 9:
        return ke > eth_h
    return False


def downsample(cur: array, max_pts: int) -> array:
    n = len(cur) // 3
    if n <= max_pts:
        return array("f", cur)
    idx = []
    for i in range(max_pts):
        j = int(round(i * (n - 1) / (max_pts - 1)))
        if i == 0:
            j = 0
        elif i == max_pts - 1:
            j = n - 1
        if not idx or idx[-1] != j:
            idx.append(j)
    out = array("f")
    for j in idx:
        out.extend(cur[j * 3 : j * 3 + 3])
    return out


def open_trace(path: Path):
    if path.suffix == ".gz":
        import gzip

        return gzip.open(path, "rt", encoding="utf-8", errors="replace")
    return path.open("r", encoding="utf-8", errors="replace")


def convert(
    path: Path,
    eth_em: float,
    eth_mu: float,
    eth_h: float,
    max_pts: int,
    show_em: float,
    show_mu: float,
    show_h: float,
) -> tuple[dict, list[float], dict[str, bytearray], dict[str, int]]:
    payloads = {key: bytearray() for key, _, _ in SPECIES}
    counts = {key: 0 for key, _, _ in SPECIES}
    packers = {
        n: struct.Struct("<Hfh" + "f" * (n * 3)) for n in range(2, max_pts + 1)
    }
    bmin = [float("inf")] * 3
    bmax = [float("-inf")] * 3
    first = None
    cur = array("f")
    pid = 0
    ke0 = 0.0
    charge = 0

    def include(points: array, ke: float, q: int, kind: str) -> None:
        n = len(points) // 3
        packer = packers.get(n)
        if packer is None:
            # Thinning can leave a length other than max_pts only when the
            # original track was shorter, which is covered, or when duplicate
            # indices collapsed. Pack with a one-off struct in that case.
            packer = struct.Struct("<Hfh" + "f" * (n * 3))
        payloads[kind] += packer.pack(n, float(ke), int(q), *points)
        counts[kind] += 1
        for i in range(n):
            x = points[i * 3]
            y = points[i * 3 + 1]
            z = points[i * 3 + 2]
            if x < bmin[0]:
                bmin[0] = x
            if y < bmin[1]:
                bmin[1] = y
            if z < bmin[2]:
                bmin[2] = z
            if x > bmax[0]:
                bmax[0] = x
            if y > bmax[1]:
                bmax[1] = y
            if z > bmax[2]:
                bmax[2] = z

    def flush() -> None:
        nonlocal pid, ke0, charge
        n = len(cur) // 3
        if n >= 2 and pass_energy(pid, ke0, eth_em, eth_mu, eth_h):
            kind = classify(pid, charge)
            if kind is not None:
                include(downsample(cur, max_pts), ke0, charge, kind)
        del cur[:]

    line_no = 0
    with open_trace(path) as handle:
        for line in handle:
            line_no += 1
            if line_no % 1_000_000 == 0:
                print(f"  {line_no:,} lines", file=sys.stderr, flush=True)
            if not line.strip():
                flush()
                continue
            w = line.split()
            if len(w) < 7:
                continue
            x = float(w[0])
            y = float(w[1])
            z = float(w[2])
            if not cur:
                pid = int(float(w[3]))
                ke0 = float(w[4])
                charge = int(float(w[5]))
                if first is None:
                    first = {
                        "pid": pid,
                        "charge": charge,
                        "ke": ke0,
                        "x": x,
                        "y": y,
                        "z": z,
                    }
            cur.append(x)
            cur.append(y)
            cur.append(z)
            # Bound one track's memory. Endpoints stay, interior is halved.
            if len(cur) // 3 >= 80_000:
                cur = downsample(cur, 40_000)
        flush()

    if sum(counts.values()) == 0:
        raise SystemExit(f"no drawable tracks in {path}")

    try:
        source = str(path.resolve().relative_to(Path(__file__).resolve().parents[1]))
    except ValueError:
        source = path.name

    bounds = bmin + bmax
    meta = {
        "format": "cosmosx-trace-view",
        "source": source,
        "units": "m",
        "axes": "x,y horizontal, z height",
        "bake": {
            "eth_em": eth_em,
            "eth_mu": eth_mu,
            "eth_h": eth_h,
            "max_pts": max_pts,
            "ke": "first-point",
        },
        "display": {
            "eth_em": max(show_em, eth_em),
            "eth_mu": max(show_mu, eth_mu),
            "eth_h": max(show_h, eth_h),
        },
        "counts": counts,
        "bounds": bounds,
        "first": first,
        "notes": (
            "色は Vis/showtrace_pv.py と ReadTraceMacro.C に合わせています。"
            "しきい値はトラック先頭の運動エネルギーです。"
            "中性子・ガンマ線・ニュートリノを含めます。既定の取り込み下限は 10 MeV です。"
        ),
    }
    return meta, bounds, payloads, counts


def write_cxs(out: Path, meta: dict, bounds: list[float], payloads: dict[str, bytearray], counts: dict[str, int]) -> None:
    meta_bytes = json.dumps(meta, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    blob = bytearray()
    blob += MAGIC
    blob += struct.pack("<II", VERSION, len(meta_bytes))
    blob += meta_bytes
    blob += struct.pack("<6f", *bounds)
    blob += struct.pack("<I", len(SPECIES))
    for key, label, color in SPECIES:
        for text in (key, label, color):
            raw = text.encode("utf-8")
            if len(raw) > 255:
                raise SystemExit(f"label too long: {text}")
            blob.append(len(raw))
            blob += raw
        blob += struct.pack("<I", counts[key])
        blob += payloads[key]
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(blob)


def read_cxs(path: Path) -> tuple[dict, list[tuple]]:
    """Return metadata and one (key, ke, charge, xyz) sample per species."""
    data = path.read_bytes()
    if data[:4] != MAGIC:
        raise SystemExit(f"not a CXS1 file: {path}")
    version, meta_len = struct.unpack_from("<II", data, 4)
    if version != VERSION:
        raise SystemExit(f"unsupported version {version}")
    offset = 12
    meta = json.loads(data[offset : offset + meta_len].decode("utf-8"))
    offset += meta_len
    offset += 6 * 4
    (n_species,) = struct.unpack_from("<I", data, offset)
    offset += 4
    samples = []
    for _ in range(n_species):
        texts = []
        for _part in range(3):
            n = data[offset]
            offset += 1
            texts.append(data[offset : offset + n].decode("utf-8"))
            offset += n
        (n_tracks,) = struct.unpack_from("<I", data, offset)
        offset += 4
        sample = None
        for _track in range(n_tracks):
            npts, ke, charge = struct.unpack_from("<Hfh", data, offset)
            offset += 8
            xyz = struct.unpack_from("<" + "f" * (npts * 3), data, offset)
            offset += npts * 12
            if sample is None:
                sample = (texts[0], ke, charge, xyz)
        samples.append(sample if sample is not None else (texts[0], None, None, ()))
    if offset != len(data):
        raise SystemExit(f"trailing bytes: {len(data) - offset}")
    return meta, samples


def self_test() -> None:
    import tempfile

    text = "\n".join(
        [
            "0 0 1000 9 1400 7 0",
            "0 0 500 9 1390 7 1",
            "",
            "1 0 400 2 1.0 -1 0",
            "2 0 200 2 0.5 -1 0",
            "3 0 0 2 0.1 -1 0",
            "",
            "0 1 300 2 0.2 1 0",
            "0 2 100 2 0.05 1 0",
            "",
            "5 5 100 3 3 1 0",
            "6 6 50 3 2.5 1 0",
            "",
            "1 1 80 4 1 1 0",
            "2 2 40 4 0.5 1 0",
            "",
            "9 9 10 1 5 0 0",
            "8 8 0 1 1 0 0",
            "",
            "0 0 20 6 1 1 0",
            "0 0 0 6 0.8 1 0",
            "",
            "0 1 25 6 0.05 0 0",
            "0 2 5 6 0.02 0 0",
            "",
            "4 0 90 7 2 0 0",
            "5 0 40 7 1.5 0 0",
        ]
    )
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / "trace"
        dst = Path(tmp) / "out.cxs"
        src.write_text(text + "\n", encoding="utf-8")
        meta, bounds, payloads, counts = convert(
            src, 0.01, 0.01, 0.01, 12, 0.01, 0.01, 0.01
        )
        write_cxs(dst, meta, bounds, payloads, counts)
        got, samples = read_cxs(dst)
        expect = {"g": 1, "e+": 1, "e-": 1, "mu": 1, "piK": 1, "N": 1, "n": 1, "A": 1, "nu": 1}
        if got["counts"] != expect:
            raise SystemExit(f"self-test counts {got['counts']} != {expect}")
        if got["first"]["pid"] != 9 or abs(got["first"]["ke"] - 1400) > 1e-3:
            raise SystemExit(f"self-test first track wrong: {got['first']}")
        nucleus = next(item for item in samples if item[0] == "A")
        if abs(nucleus[3][2] - 1000) > 0.05 or abs(nucleus[3][5] - 500) > 0.05:
            raise SystemExit(f"self-test nucleus xyz wrong: {nucleus}")
    print("self-test ok")


def main() -> None:
    here = Path(__file__).resolve().parents[1]
    default_in = here / "cosmosX.old/Application/Example/FirstKiss/trace1"
    default_out = here / "web/data/firstkiss.cxs"
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("trace", nargs="?", type=Path, default=default_in)
    p.add_argument("-o", "--output", type=Path, default=default_out)
    p.add_argument("--eth-em", type=float, default=0.01, help="bake cut for e±, gamma, nu [GeV] (default 10 MeV)")
    p.add_argument("--eth-mu", type=float, default=0.01, help="bake cut for muons [GeV] (default 10 MeV)")
    p.add_argument("--eth-h", type=float, default=0.01, help="bake cut for hadrons/neutrons/nuclei [GeV] (default 10 MeV)")
    p.add_argument("--show-em", type=float, default=0.01, help="initial slider for e± / gamma [GeV]")
    p.add_argument("--show-mu", type=float, default=0.01, help="initial slider for muons [GeV]")
    p.add_argument("--show-h", type=float, default=0.01, help="initial slider for hadrons [GeV]")
    p.add_argument("--max-pts", type=int, default=12, help="points kept per track")
    p.add_argument("--self-test", action="store_true")
    args = p.parse_args()
    if args.self_test:
        self_test()
        return
    if args.max_pts < 2 or args.max_pts > 80:
        raise SystemExit("--max-pts must be between 2 and 80")
    path = args.trace.expanduser().resolve()
    if not path.is_file():
        raise SystemExit(f"not found: {path}")
    print(f"reading {path}", file=sys.stderr)
    meta, bounds, payloads, counts = convert(
        path,
        args.eth_em,
        args.eth_mu,
        args.eth_h,
        args.max_pts,
        args.show_em,
        args.show_mu,
        args.show_h,
    )
    write_cxs(args.output, meta, bounds, payloads, counts)
    check, _samples = read_cxs(args.output)
    if check["counts"] != counts:
        raise SystemExit("rewrite check failed")
    size = args.output.stat().st_size
    print(f"wrote {args.output} ({size / 1e6:.1f} MB)")
    for key, label, _ in SPECIES:
        print(f"  {label:12s} {counts[key]:8d}")


if __name__ == "__main__":
    main()
