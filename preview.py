"""Serve the bundled studio on loopback only."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

bundle = Path(__file__).with_name('Lossy Memory.html')


class Preview(BaseHTTPRequestHandler):
    def do_GET(self):
        if urlsplit(self.path).path != '/':
            self.send_error(404)
            return
        data = bundle.read_bytes()
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Robots-Tag', 'noindex, nofollow')
        self.end_headers()
        if self.command == 'GET':
            self.wfile.write(data)

    do_HEAD = do_GET


if __name__ == '__main__':
    if not bundle.exists():
        raise SystemExit('Run python3 bundle.py first.')
    with ThreadingHTTPServer(('127.0.0.1', 8096), Preview) as server:
        print('Lossy Memory is running at http://127.0.0.1:8096/', flush=True)
        server.serve_forever()
