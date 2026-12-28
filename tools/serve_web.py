"""Run the extracted Sitara game on this computer. Requires Python 3.9+."""
import argparse
import hashlib
import json
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser


def digest(path):
    total = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(256*1024), b""):
            total.update(block)
    return total.hexdigest()


def verify_site(folder):
    """Report incomplete extractions before a browser can cache part of a build."""
    index = folder/"build-info.json"
    if not index.is_file():
        raise ValueError("Missing build-info.json")
    info = json.loads(index.read_text(encoding="utf8"))
    files = info.get("site") if isinstance(info,dict) else None
    required = {"index.html", "flight.html", "assembly.json", "pilot.wasm", "effects.wasm",
                "pilot.mjs", "effects.mjs", "T_Grove.png", "stands.bin", "stands-low.bin"}
    if (not isinstance(files,dict) or info.get("schema")!=1 or not required.issubset(files)
            or info.get("count")!=len(files) or not re.fullmatch("[a-f0-9]{64}",str(info.get("model","")))):
        raise ValueError("The site index is incomplete.")
    site = folder/"site"
    # Only look up names actually found in this extracted site. Extra OS
    # metadata neither expands the verification scope nor breaks the launch.
    actual = {p.relative_to(site).as_posix():p for p in site.rglob("*") if p.is_file() and not p.is_symlink()}
    for name, value in files.items():
        if name not in actual:
            raise ValueError("Missing site/"+name)
        if digest(actual[name])!=value:
            raise ValueError("Incomplete or changed site/"+name)
    return info["model"],len(files)


class GameFiles(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".wasm": "application/wasm",
                      ".mjs": "text/javascript", ".js": "text/javascript", ".glb": "model/gltf-binary"}

    def list_directory(self, path):
        self.send_error(404)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_request(self, code="-", size="-"):
        if str(code).startswith(("4", "5")):
            super().log_request(code, size)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-open", action="store_true", help="print the link without opening a browser")
    parser.add_argument("--low", action="store_true", help="start with low graphics and WebGL 2")
    parser.add_argument("--verify-only", action="store_true", help="check the extracted files and exit")
    args = parser.parse_args()
    folder = Path(__file__).resolve().parent
    try:
        model, count = verify_site(folder)
    except (OSError, ValueError) as error:
        parser.exit(1, f"{error}\nExtract the whole Sitara ZIP into a new folder and try again.\n")
    print(f"Sitara model {model[:12]} · {count} site files checked.", flush=True)
    if args.verify_only:
        return
    site = folder / "site"
    # The fixed origin keeps browser checkpoints accessible across package updates.
    try:
        server = ThreadingHTTPServer(("127.0.0.1", 4179), partial(GameFiles, directory=str(site)))
    except OSError as exc:
        parser.exit(1, f"Could not open port 4179. Close any earlier Sitara server with Ctrl+C and retry.\n{exc}\n")
    with server:
        url = "http://127.0.0.1:4179/flight.html"
        if args.low:
            url += "?quality=low&backend=gl"
        print("Open", url, "\nLeave this window running while playing. Press Ctrl+C here to stop.", flush=True)
        try:
            if not args.no_open:
                webbrowser.open(url)
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
