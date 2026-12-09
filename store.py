"""Run Aakriti's local storefront preview with persistent sample orders."""
import argparse
import json
import sqlite3
import uuid
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
STATIC = ROOT / "dist"
PRICES = {p["id"]: p["packs"] for p in json.loads((STATIC / "catalog.json").read_text(encoding="utf-8-sig"))}

class Store(SimpleHTTPRequestHandler):
    def do_POST(self):
        if self.path != "/api/orders":
            return self.send_error(404)
        try:
            length = int(self.headers.get("Content-Length", 0))
            if not 0 < length <= 8192:
                raise ValueError()
            data = json.loads(self.rfile.read(length))
            key = str(uuid.UUID(data["key"]))
            name, address = data["recipient"].strip(), data["address"].strip()
            if not 0 < len(name) <= 80 or not 0 < len(address) <= 400:
                raise ValueError()
            items = data["items"]
            if not isinstance(items, list) or not 1 <= len(items) <= 6:
                raise ValueError()
            total = 0
            seen = set()
            for item in items:
                sku = item["id"], item["pack"]
                qty = item["qty"]
                if sku in seen or type(qty) is not int or not 1 <= qty <= 99:
                    raise ValueError()
                total += PRICES[sku[0]][sku[1]] * qty
                seen.add(sku)
        except (ValueError, AttributeError, KeyError, TypeError):
            return self.send_error(400, "Invalid order")
        payload = json.dumps([name, address, items], sort_keys=True)
        with sqlite3.connect(self.server.database) as db:
            reference = "AQ-" + uuid.uuid4().hex[:12].upper()
            db.execute("INSERT OR IGNORE INTO orders VALUES(?,?,?,?)", (key, reference, total, payload))
            reference, total, saved = db.execute("SELECT reference,total,payload FROM orders WHERE key=?", (key,)).fetchone()
            if saved != payload:
                return self.send_error(409, "Order already saved with different details")
        result = json.dumps(dict(reference=reference, total=total)).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(result)))
        self.end_headers()
        self.wfile.write(result)

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=61412)
    parser.add_argument("--database", type=Path, default=ROOT / "local-data" / "orders.sqlite3")
    args = parser.parse_args()
    args.database.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(args.database) as db:
        db.execute("CREATE TABLE IF NOT EXISTS orders(key TEXT PRIMARY KEY, reference TEXT UNIQUE, total INTEGER, payload TEXT)")
    server = ThreadingHTTPServer(("127.0.0.1", args.port), partial(Store, directory=STATIC))
    server.database = args.database
    server.serve_forever()
