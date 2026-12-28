"""Run the extracted Sitara game on this computer. Requires Python 3.9+."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser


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
    args = parser.parse_args()
    site = Path(__file__).resolve().parent / "site"
    if not (site / "flight.html").is_file():
        parser.error("Extract the whole Sitara folder and run the launcher inside it.")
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
