"""Run the extracted Sitara game on this computer. Requires Python 3.9+."""
import argparse
import hashlib
import json
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlencode
import webbrowser


def digest_stream(f):
    total = hashlib.sha256()
    for block in iter(lambda: f.read(256*1024), b""):
        total.update(block)
    return total.hexdigest()


def digest(path):
    with path.open("rb") as f:
        return digest_stream(f)


def checked_files(info):
    """Use the same required runtime files for a ZIP and a local folder."""
    files = info.get("site") if isinstance(info,dict) else None
    required = {"index.html", "flight.html", "assembly.json", "pilot.wasm", "effects.wasm",
                "hall.glb", "hall-low.glb", "hall.json",
                "pilot.mjs", "effects.mjs", "T_Grove.png", "night.bin", "peninsula.jpg",
                "peninsula-night.bin", "night-world.bin", "night-world-low.bin",
                "shore.bin", "cut.bin", "cut-low.bin", "stands.bin", "stands-low.bin"}
    if (not isinstance(files,dict) or info.get("schema")!=1 or not required.issubset(files)
            or info.get("count")!=len(files) or not re.fullmatch("[a-f0-9]{64}",str(info.get("model","")))):
        raise ValueError("The site index is incomplete.")
    return files


def verify_site(folder):
    """Report incomplete extractions before a browser can cache part of a build."""
    index = folder/"build-info.json"
    if not index.is_file():
        raise ValueError("Missing build-info.json")
    info = json.loads(index.read_text(encoding="utf8"))
    files = checked_files(info)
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


def address(port, low, film=False):
    if not 1 <= port <= 65535:
        raise ValueError("Choose a local port from 1 to 65535.")
    query = {}
    if film:
        query.update(film="india", reel="flight")
    if low:
        query.update(quality="low", backend="gl")
    return f"http://127.0.0.1:{port}/flight.html" + ("?" + urlencode(query) if query else "")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-open", action="store_true", help="print the link without opening a browser")
    parser.add_argument("--film", action="store_true", help="open the editable launch film with two passes over India")
    parser.add_argument("--low", action="store_true", help="start with low graphics and WebGL 2")
    parser.add_argument("--verify-only", action="store_true", help="check the extracted files and exit")
    parser.add_argument("--port", type=int, default=4179,
                        help="use a separate loopback port for testing, with separate browser saves")
    args = parser.parse_args()
    folder = Path(__file__).resolve().parent
    try:
        url = address(args.port, args.low, args.film)
    except ValueError as error:
        parser.error(str(error))
    try:
        model, count = verify_site(folder)
    except (OSError, ValueError) as error:
        parser.exit(1, f"{error}\nExtract the whole Sitara ZIP into a new folder and try again.\n")
    print(f"Sitara model {model[:12]} · {count} site files checked.", flush=True)
    if args.verify_only:
        return
    site = folder / "site"
    # The default origin keeps browser checkpoints accessible across package updates.
    try:
        server = ThreadingHTTPServer(("127.0.0.1", args.port), partial(GameFiles, directory=str(site)))
    except OSError as exc:
        parser.exit(1, f"Could not open port {args.port}. Close any earlier Sitara server with Ctrl+C and retry.\n{exc}\n")
    with server:
        if args.port != 4179:
            print("This port uses separate browser saves. Use Flight files to transfer them.", flush=True)
        print("Open", url, "\nLeave this window running while playing. Press Ctrl+C here to stop.", flush=True)
        try:
            if not args.no_open:
                webbrowser.open(url)
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
