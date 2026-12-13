"""Loopback-only fallback, with a per-process URL fragment capability."""

import argparse
import hmac
import json
import os
import secrets
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Lock
from urllib.parse import urlencode

from context import Sheet, collect, export, preview, revision
from plasticity import bridge
from review import ROOT, mesh_detail


def html():
    bundle = (ROOT / "dist" / "geometry.js").read_text(encoding="utf8")
    notice = (ROOT / "THIRD_PARTY_NOTICES.md").read_text(encoding="utf8")
    return (
        (ROOT / "ui.html")
        .read_text(encoding="utf8")
        .replace("/*STYLE*/", (ROOT / "ui.css").read_text(encoding="utf8"))
        .replace(
            "/*SCRIPT*/",
            "/*"
            + notice
            + "*/\n"
            + bundle.replace("</script", r"<\/script")
            + "\n"
            + (ROOT / "cad.js").read_text(encoding="utf8")
            + "\n"
            + (ROOT / "ui.js").read_text(encoding="utf8"),
        )
    )


def sheet_capture(scopes, mode, source="blender"):
    rev, data = collect(source, scopes, mode)
    return {"revision": rev, "sheet": preview(data)}


TOKEN = os.environ.get("BLENDER_PREVIEW_TOKEN") or secrets.token_urlsafe(32)
LOCK = Lock()


class Handler(BaseHTTPRequestHandler):
    def reply(self, status, data, kind="application/json"):
        body = (data if isinstance(data, str) else json.dumps(data)).encode()
        self.send_response(status)
        self.send_header("Content-Type", kind + "; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'; frame-ancestors 'none'",
        )
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.headers.get("Host") != self.server.host:
            return self.reply(403, {})
        if self.path == "/":
            self.reply(200, html(), "text/html")
        else:
            self.reply(404, {})

    def do_POST(self):
        if (
            self.headers.get("Host") != self.server.host
            or self.headers.get("Origin") != "http://" + self.server.host
            or not hmac.compare_digest(self.headers.get("Authorization", ""), "Bearer " + TOKEN)
        ):
            return self.reply(403, {"error": "请使用启动时提供的完整链接"})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 4194304:
                raise ValueError("无效的请求长度")
            args = json.loads(self.rfile.read(length))
            if self.path == "/sheet_revision":
                result = (
                    bridge.capture(kind="check")
                    if args.get("source") == "plasticity"
                    else {"revision": revision()}
                )
            elif self.path == "/plasticity_capture":
                result = bridge.capture(args["body_ids"], args.get("known_revision", ""))
            elif self.path == "/geometry":
                with LOCK:
                    result = {"items": mesh_detail(args["items"])}
            elif self.path == "/sheet_capture":
                with LOCK:
                    result = sheet_capture(**args)
            elif self.path == "/save_review":
                with LOCK:
                    result = {"reference": export(Sheet(**args["sheet"]))["reference"]}
            else:
                return self.reply(404, {})
        except (OSError, RuntimeError, ValueError, KeyError, TypeError) as err:
            return self.reply(400, {"error": str(err)})
        self.reply(200, result)

    def log_request(self, code="-", size="-"):
        if int(code) >= 400:
            super().log_request(code, size)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=0)
    parser.add_argument("--no-open", action="store_true")
    parser.add_argument("--source", choices=["blender", "plasticity"], default="blender")
    parser.add_argument("--scope", action="append", default=[])
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", args.port), Handler) as server:
        server.host = f"127.0.0.1:{server.server_port}"
        url = f"http://{server.host}/#{TOKEN}"
        if args.source == "plasticity":
            url += "&source=plasticity"
        if args.scope:
            url += "&" + urlencode({"scope": args.scope}, doseq=True)
        print(url, flush=True)
        if not args.no_open:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
