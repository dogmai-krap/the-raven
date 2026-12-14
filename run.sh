#!/usr/bin/env bash
# 게임 실행 (Linux / macOS): 로컬 서버를 띄우고 기본 브라우저로 연다.
# 서버는 no-cache 헤더를 보내므로 JS를 고친 뒤 새로고침만 하면 최신 코드가 로드된다.
cd "$(dirname "$0")"
PORT=${PORT:-8765}
python3 - "$PORT" >/dev/null 2>&1 <<'PY' &
import sys, http.server
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, must-revalidate')
        super().end_headers()
http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1])), H).serve_forever()
PY
SRV=$!
trap 'kill $SRV' EXIT
sleep 0.5
URL="http://localhost:$PORT/index.html?t=$(date +%s)"
if [ "$(uname)" = "Darwin" ]; then open "$URL"; else xdg-open "$URL"; fi
echo "Serving on http://localhost:$PORT  (Ctrl+C to stop)"
wait $SRV
