"""Importador de demos local: recebe a .dem enviada pela página Demos do site, lê e publica.

Uso: dois cliques em "Abrir importador de demos.bat" (ou rode com o Python do cs2coach):
  D:/Desenvolvimento/cs2coach/.venv/Scripts/python ferramentas/servidor_demos.py

Escuta só em 127.0.0.1:8766 e só aceita pedidos do site do TFT. Para cada demo: grava num arquivo
temporário, descompacta se vier em .gz, roda ferramentas/importar_demo.py e publica com git push.
"""
import gzip, json, os, shutil, subprocess, sys, tempfile, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8766
ORIGINS = {"https://tft-cs.vercel.app", "https://bryanmelo95.github.io", "http://localhost:8765", "http://127.0.0.1:8765"}
LOCK = threading.Lock()  # uma importação por vez


def run(cmd):
    p = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace")
    return p.returncode, (p.stdout + p.stderr).strip()


class Handler(BaseHTTPRequestHandler):
    def cors(self):
        origin = self.headers.get("Origin", "")
        if origin in ORIGINS:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.send_header("Access-Control-Allow-Private-Network", "true")

    def reply(self, code, data):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.cors()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.cors()
        self.end_headers()

    def do_GET(self):
        if urlparse(self.path).path == "/status":
            self.reply(200, {"ok": True, "ocupado": LOCK.locked()})
        else:
            self.reply(404, {"ok": False})

    def do_POST(self):
        if self.headers.get("Origin", "") not in ORIGINS:
            self.reply(403, {"ok": False, "erro": "Pedido de um site que não é o do TFT."})
            return
        url = urlparse(self.path)
        if url.path != "/importar":
            self.reply(404, {"ok": False})
            return
        if not LOCK.acquire(blocking=False):
            self.reply(409, {"ok": False, "erro": "Já tem uma demo sendo importada. Espere terminar."})
            return
        tmp = tempfile.mkdtemp(prefix="tft-demo-")
        try:
            q = {k: v[0] for k, v in parse_qs(url.query).items()}
            nome = os.path.basename(q.get("nome", "demo.dem")) or "demo.dem"
            size = int(self.headers.get("Content-Length", "0"))
            path = os.path.join(tmp, nome)
            with open(path, "wb") as f:
                left = size
                while left > 0:
                    chunk = self.rfile.read(min(1 << 20, left))
                    if not chunk:
                        break
                    f.write(chunk)
                    left -= len(chunk)
            if nome.lower().endswith(".gz"):
                dem = path[:-3]
                with gzip.open(path, "rb") as src, open(dem, "wb") as dst:
                    shutil.copyfileobj(src, dst)
                path = dem
            elif not nome.lower().endswith(".dem"):
                self.reply(400, {"ok": False, "erro": "Envie o arquivo .dem (ou .dem.gz). Se veio em .zip ou .zst, extraia antes."})
                return

            args = [sys.executable, "-I", os.path.join("ferramentas", "importar_demo.py"), path]
            for k, flag in (("adversario", "--adversario"), ("data", "--data"), ("campeonato", "--campeonato"),
                            ("time", "--time"), ("lado", "--lado-inicial")):
                if q.get(k):
                    args += [flag, q[k]]
            print(f"Importando {nome}…", flush=True)
            code, log = run(args)
            print(log, flush=True)
            if code != 0:
                self.reply(422, {"ok": False, "erro": log.splitlines()[-1] if log else "A leitura da demo falhou.", "log": log})
                return
            pronto = next((l for l in log.splitlines() if l.startswith("Pronto:")), "")
            mid = pronto.split("·")[0].replace("Pronto:", "").strip() if pronto else ""

            run(["git", "add", "public/data/demos", "ferramentas/steamids.json"])
            run(["git", "commit", "-m", f"Demo: {mid or nome}", "--", "public/data/demos", "ferramentas/steamids.json"])
            code, glog = run(["git", "push"])
            print(glog or "Publicado.", flush=True)
            if code != 0:
                self.reply(500, {"ok": False, "erro": "A demo foi lida, mas não consegui publicar (git push). Os arquivos ficaram em public/data/demos.", "log": glog})
                return
            self.reply(200, {"ok": True, "id": mid, "resumo": pronto.replace("Pronto:", "").strip()})
        except Exception as e:  # noqa: BLE001
            self.reply(500, {"ok": False, "erro": str(e)})
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
            if LOCK.locked():
                LOCK.release()

    def log_message(self, fmt, *a):
        pass


if __name__ == "__main__":
    print(f"Importador de demos ligado em http://127.0.0.1:{PORT}. Deixe esta janela aberta e use o botão Importar demo no site.", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
