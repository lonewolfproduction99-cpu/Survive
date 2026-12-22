"""Write playgama-bridge-config.json next to an exported game (tools/export.sh calls this).

The Playgama Bridge extension passes its options inline (window.bridgeOptions), but the Bridge SDK still fetches
./playgama-bridge-config.json, and Playgama's build check wants the file: this writes the same options there.
Usage: python3 tools/publish/bridge_config.py <export dir>
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def bridge_options():
    with open(os.path.join(ROOT, "game", "Survive.json"), encoding="utf8") as f:
        project = json.load(f)
    ext = next((e for e in project.get("eventsFunctionsExtensions", []) if e["name"].lower() == "playgamabridge"), None)
    if not ext:
        return None
    fn = next(f for f in ext["eventsFunctions"] if f["name"] == "onFirstSceneLoaded")
    code = fn["events"][0]["inlineCode"]
    code = code if isinstance(code, str) else "\n".join(code)
    m = re.search(r"window\.bridgeOptions = (\{.*?\n\})\n", code, re.S)
    if not m:
        raise SystemExit("PlaygamaBridge: window.bridgeOptions not found (a new extension version?)")
    return json.loads(m.group(1))


if __name__ == "__main__":
    out = sys.argv[1]
    opts = bridge_options()
    if opts is None:
        print("No Playgama Bridge in this build: no config written")
    else:
        with open(os.path.join(out, "playgama-bridge-config.json"), "w", encoding="utf8") as f:
            json.dump(opts, f, indent=4)
        print("Wrote playgama-bridge-config.json")
