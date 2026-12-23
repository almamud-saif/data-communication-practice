"""Local web server for the Data Communication Lab.

Standard library only, so it runs on a plain Python 3.10+ install with
nothing to pip install. Serves the frontend and the JSON API:

    GET  /api/health
    POST /api/compute    {"module": "hamming", "data": "1011", "parity": "even"}
"""
import argparse
import json
import mimetypes
import os
import socket
import sys
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from datacomm import ValidationError, compute  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
FRONTEND = ROOT / "frontend"
MAX_BODY = 256 * 1024


class Handler(BaseHTTPRequestHandler):
    server_version = "DataCommLab/2.0"

    def log_message(self, fmt, *args):  # keep the console clean
        if os.environ.get("DATACOMM_DEBUG"):
            super().log_message(fmt, *args)

    def _send_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path == "/api/health":
            return self._send_json(200, {"status": "ok"})
        if path == "/":
            path = "/index.html"
        target = (FRONTEND / path.lstrip("/")).resolve()
        if FRONTEND.resolve() not in target.parents or not target.is_file():
            return self._send_json(404, {"error": "Not found."})
        body = target.read_bytes()
        content_type = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
        self.send_response(200)
        self.send_header("Content-Type", content_type + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        path = self.path.split("?", 1)[0]
        if path != "/api/compute":
            return self._send_json(404, {"error": "Not found."})
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if length <= 0 or length > MAX_BODY:
            return self._send_json(400, {"error": "Invalid request body."})
        try:
            payload = json.loads(self.rfile.read(length).decode("utf-8"))
            return self._send_json(200, compute(payload))
        except ValidationError as exc:
            return self._send_json(400, {"error": str(exc)})
        except (ValueError, UnicodeDecodeError):
            return self._send_json(400, {"error": "Request body must be valid JSON."})
        except Exception:  # pragma: no cover - last-resort guard
            return self._send_json(500, {"error": "Something went wrong in the backend."})


def free_port(start):
    for port in range(start, start + 50):
        with socket.socket() as sock:
            try:
                sock.bind(("127.0.0.1", port))
                return port
            except OSError:
                continue
    raise RuntimeError("No free port found.")


def main():
    parser = argparse.ArgumentParser(description="Data Communication Lab server")
    parser.add_argument("--port", type=int, default=8766)
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()

    port = free_port(args.port)
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    url = f"http://127.0.0.1:{port}"
    print("=" * 56)
    print("  Data Communication Lab is running")
    print(f"  Open: {url}")
    print("  Press Ctrl+C to stop.")
    print("=" * 56)
    if not args.no_browser:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped. Goodbye!")


if __name__ == "__main__":
    main()
