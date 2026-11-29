#!/usr/bin/env python3
"""Tiny throttled download server for manual and end-to-end checks.

  python scripts/slow-server.py            # 127.0.0.1:8099
  /big.bin    24 MiB with Content-Length, ~2 MB/s
  /stream.bin  6 MiB via chunked encoding (no Content-Length)
  /            page with both links
"""
# -*- coding: utf-8 -*-
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HOST, PORT = '127.0.0.1', 8099
BIG_SIZE = 24 * 1024 * 1024
STREAM_SIZE = 6 * 1024 * 1024
CHUNK = 160 * 1024
SLEEP = 0.08

PAGE = b"""<!doctype html><meta charset=utf-8><title>slow downloads</title>
<body style="font:16px system-ui;padding:40px">
<h1>slow downloads</h1>
<p><a href="/big.bin">big.bin (24 MiB, Content-Length, ~2 MB/s)</a></p>
<p><a href="/stream.bin">stream.bin (6 MiB, chunked, no Content-Length)</a></p>
</body>"""


class Handler(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, fmt, *args):
        pass

    def do_GET(self):
        if self.path in ('/', '/index.html'):
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(PAGE)))
            self.end_headers()
            self.wfile.write(PAGE)
            return
        if self.path.startswith('/big.bin'):
            self.stream(BIG_SIZE, length=True)
            return
        if self.path.startswith('/stream.bin'):
            self.stream(STREAM_SIZE, length=False)
            return
        self.send_error(404)

    def stream(self, size, length):
        self.send_response(200)
        self.send_header('Content-Type', 'application/octet-stream')
        if length:
            self.send_header('Content-Length', str(size))
            self.end_headers()
            payload = b'x' * CHUNK
            sent = 0
            while sent < size:
                n = min(CHUNK, size - sent)
                self.wfile.write(payload[:n])
                sent += n
                time.sleep(SLEEP)
        else:
            self.send_header('Transfer-Encoding', 'chunked')
            self.end_headers()
            payload = b'y' * CHUNK
            sent = 0
            while sent < size:
                n = min(CHUNK, size - sent)
                self.wfile.write(b'%x\r\n' % n + payload[:n] + b'\r\n')
                sent += n
                time.sleep(SLEEP)
            self.wfile.write(b'0\r\n\r\n')


if __name__ == '__main__':
    print(f'listening on http://{HOST}:{PORT}')
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
