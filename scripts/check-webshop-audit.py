"""Recalculate metrics from the archived predictions. Never execute notebook cells."""
import ast
import base64
import io
import json
import lzma
import re
import statistics
import sys
import tarfile
from collections import Counter
from pathlib import Path
from urllib.request import urlopen

SOURCE = "https://raw.githubusercontent.com/shaoxiangm/webshop-split-audit/7b1514754b397c331bdd650ff9bea4b5f2df0655/WebShop_Audit.ipynb"


def read_runs():
    if len(sys.argv) > 1:
        raw = Path(sys.argv[1]).read_bytes()
    else:
        with urlopen(SOURCE, timeout=20) as response:
            raw = response.read(2_000_001)
    if len(raw) > 2_000_000:
        raise ValueError("Unexpected notebook size")
    cell = "".join(json.loads(raw)["cells"][1]["source"])
    # Only read the constant assigned to 'encoded'. No import or execution of remote code.
    values = [line.value.value for line in ast.parse(cell).body
              if isinstance(line, ast.Assign) and isinstance(line.value, ast.Constant)
              and any(isinstance(t, ast.Name) and t.id == "encoded" for t in line.targets)]
    encoded, = values
    compressed = base64.b64decode(encoded, validate=True)
    stream = lzma.LZMADecompressor(memlimit=100_000_000)
    payload = stream.decompress(compressed, max_length=32_000_000)
    if not stream.eof:
        raise ValueError("Archive exceeds size limit")
    runs = {}
    with tarfile.open(fileobj=io.BytesIO(payload), mode="r:") as archive:
        for member in archive:
            name = Path(member.name).name
            if member.isfile() and re.fullmatch(r"[ABC](42|137|2026)\.json", name):
                if member.size > 3_000_000 or name[:-5] in runs:
                    raise ValueError("Unexpected record file")
                runs[name[:-5]] = json.load(archive.extractfile(member))["rows"]
    return runs


def tokens(text):
    return Counter(re.findall("[a-z0-9]+", text.lower()))


def best_f1(row):
    prediction = tokens(row["pred"])
    scores = []
    for reference in row["references"]:
        target = tokens(reference)
        matched = sum(min(count, target[word]) for word, count in prediction.items())
        scores.append(2 * matched / max(1, sum(prediction.values()) + sum(target.values())))
    return max(scores)


runs = read_runs()
keys = None
scores = {}
for group in "ABC":
    for seed in (42, 137, 2026):
        rows = runs[group + str(seed)]
        split_ids = {(r["split"], r["id"]) for r in rows}
        assert len(split_ids) == len(rows) == 531
        assert keys is None or keys == split_ids
        keys = split_ids
        for split, count in [("dev", 53), ("test", 478)]:
            selected = [row for row in rows if row["split"] == split]
            assert len(selected) == count
            recomputed = [best_f1(row) for row in selected]
            assert all(abs(f1 - row["f1"]) < 1e-9 for f1, row in zip(recomputed, selected))
            scores[group, seed, split, "F1"] = statistics.mean(recomputed) * 100
            scores[group, seed, split, "NLL"] = statistics.mean(row["nll"] for row in selected)

for reference in "AC":
    for split, metric in [("dev", "F1"), ("test", "F1"), ("test", "NLL")]:
        delta = [scores["B", seed, split, metric] - scores[reference, seed, split, metric]
                 for seed in (42, 137, 2026)]
        unit = " pp" if metric == "F1" else ""
        print(f"B - {reference} {split} {metric}: {statistics.mean(delta):+.5f}{unit}")
