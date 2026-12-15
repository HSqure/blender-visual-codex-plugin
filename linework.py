"""Bounded, nonblocking transport for native Plasticity hidden-line drawings."""

import atexit
import base64
import hashlib
import json
import zlib
from collections import OrderedDict
from concurrent.futures import ThreadPoolExecutor
from threading import Lock

from plasticity import VIEWS, Bridge

CHUNK = 384 * 1024


class DrawingJobs:
    """One active export. Clients poll only while they still want that scope."""

    def __init__(self, capture, limit=64 * 1024 * 1024):
        self.capture = capture
        self.limit = limit
        self.lock = Lock()
        self.worker = ThreadPoolExecutor(max_workers=1, thread_name_prefix="native-drawing")
        self.active = None
        self.results = OrderedDict()
        self.size = 0

    def _export(self, ids, scene):
        data = self.capture(ids, expected_scene=scene)
        if data.get("busy"):
            return "stale" if data.get("stale") else "busy"
        encoded = {}
        for view in VIEWS:
            raw = json.dumps(data["views"][view], separators=(",", ":")).encode()
            encoded[view] = base64.b64encode(zlib.compress(raw, 3)).decode("ascii")
        return encoded

    def _collect(self, wanted):
        key, future = self.active
        self.active = None
        # A different scope must not inherit the previous export's failure.
        if future.exception() is not None and key != wanted:
            return None
        views = future.result()
        if isinstance(views, str):
            return {"revision": key, views: True} if key == wanted else None
        size = sum(map(len, views.values()))
        if size > self.limit:
            if key == wanted:
                raise ValueError("Drawing too large. Isolate fewer solids.")
            return None
        while self.results and (self.size + size > self.limit or len(self.results) >= 4):
            _, removed = self.results.popitem(last=False)
            self.size -= sum(map(len, removed.values()))
        self.results[key] = views
        self.size += size
        return None

    def request(self, body_ids, scene="", job="", view="", offset=0):
        with self.lock:
            if job:
                if job not in self.results or view not in VIEWS:
                    raise ValueError("Drawing unavailable. Refresh the view.")
                self.results.move_to_end(job)
                text = self.results[job][view]
                if type(offset) is not int or not 0 <= offset < len(text):
                    raise ValueError("Invalid drawing offset")
                end = offset + CHUNK
                return {"revision": job, "part": text[offset:end], "more": end < len(text)}
            if not scene or not body_ids or any(type(i) is not int or i < 0 for i in body_ids):
                raise ValueError("Expected a drawing revision and visible solid IDs")
            ids = sorted(set(body_ids))
            key = hashlib.sha256(json.dumps([scene, ids]).encode()).hexdigest()
            if self.active and self.active[1].done():
                response = self._collect(key)
                if response:
                    return response
            if key in self.results:
                self.results.move_to_end(key)
                return {"revision": key}
            if not self.active:
                self.active = key, self.worker.submit(self._export, ids, scene)
            return {"revision": key, "pending": True}


# A long drawing must not hold the model/revision bridge's lock.
drawing_bridge = Bridge()
atexit.register(drawing_bridge.close)
drawings = DrawingJobs(drawing_bridge.capture)
