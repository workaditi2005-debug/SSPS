"""SSPS desktop client. Opens a native window on the server in config.json.
If server_url is local (default), an embedded server is started automatically."""
import os, sys, json, socket, threading, time
from urllib.parse import urlparse
import webview
import app as backend

CFG = os.path.join(backend.DATA, "config.json")
cfg = {"server_url": "http://127.0.0.1:5000"}
if os.path.exists(CFG):
    cfg.update(json.load(open(CFG)))
else:
    json.dump(cfg, open(CFG, "w"), indent=2)

u = urlparse(cfg["server_url"])
host, port = u.hostname, u.port or 80


def up():
    try:
        socket.create_connection((host, port), timeout=0.5).close()
        return True
    except OSError:
        return False


if host in ("127.0.0.1", "localhost") and not up():
    threading.Thread(target=backend.serve, args=("127.0.0.1", port), daemon=True).start()

for _ in range(40):
    if up():
        break
    time.sleep(0.25)

webview.settings["ALLOW_DOWNLOADS"] = True
webview.create_window("Student Skill Portfolio System", cfg["server_url"], width=1280, height=820, min_size=(980, 640))
webview.start()
