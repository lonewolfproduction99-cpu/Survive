"""Rewrite data/game_data.json in its readable layout: one line per table row, item or setting.

Usage: python3 tools/fmt_data.py   (run after a script changes the data)"""
import json
import os

P = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "game_data.json")


def one(v):
    return json.dumps(v, ensure_ascii=False)


def fmt(d):
    out = ["{"]
    keys = list(d)
    for i, k in enumerate(keys):
        v = d[k]
        end = "," if i < len(keys) - 1 else ""
        if isinstance(v, list):
            rows = [" " + "  " + one(x) for x in v]
            out.append(" %s: [\n%s\n ]%s" % (one(k), ",\n".join(rows), end))
        elif isinstance(v, dict):
            rows = ["  %s: %s" % (one(kk), one(vv)) for kk, vv in v.items()]
            out.append(" %s: {\n%s\n }%s" % (one(k), ",\n".join(rows), end))
        else:
            out.append(" %s: %s%s" % (one(k), one(v), end))
    out.append("}")
    return "\n".join(out) + "\n"


if __name__ == "__main__":
    d = json.load(open(P, encoding="utf-8"))
    open(P, "w", encoding="utf-8").write(fmt(d))
    assert json.load(open(P, encoding="utf-8")) == d
    print("formatted", P)
