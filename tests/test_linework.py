import base64
import json
import random
import time
import unittest
import zlib
from functools import partial
from threading import Event
from unittest.mock import Mock, patch

import server
from linework import DrawingJobs
from plasticity import VIEWS


def finish(request):
    for _ in range(300):
        result = request()
        if not result.get("pending"):
            return result
        time.sleep(0.01)
    raise AssertionError("Drawing never finished")


class Linework(unittest.TestCase):
    def setUp(self):
        self.data = {"revision": "native", "views": {v: {"visible": v} for v in VIEWS}}
        self.capture = Mock(return_value=self.data)
        self.jobs = DrawingJobs(self.capture)
        self.addCleanup(self.jobs.worker.shutdown)

    def test_chunked_mcp_roundtrip_without_text_duplicate_or_reexport(self):
        view = self.data["views"]["front"]
        view["visible"] = random.Random(9).randbytes(800_000).hex()
        with patch.object(server, "drawings", self.jobs):

            def request():
                reply = server.plasticity_capture([3, 4], scene="scene")
                self.assertFalse(reply.content)
                return reply.structuredContent

            key = finish(request)["revision"]
            text = ""
            calls = 0
            while True:
                reply = server.plasticity_capture([], job=key, view="front", offset=len(text))
                self.assertLess(len(reply.model_dump_json()), 512 * 1024)
                chunk = reply.structuredContent
                calls += 1
                text += chunk["part"]
                if not chunk["more"]:
                    break
            self.assertGreater(calls, 1)
            self.assertEqual(json.loads(zlib.decompress(base64.b64decode(text))), view)
            self.assertEqual(request()["revision"], key)
            self.capture.assert_called_once()

    def test_duplicate_pending_work_is_coalesced_and_scope_and_scene_are_distinct(self):
        gate = Event()
        self.capture.side_effect = lambda *a, **kw: gate.wait(3) and self.data
        try:
            for ids in ([3, 4], [4, 3], [5]):
                self.assertTrue(self.jobs.request(ids, scene="A")["pending"])
        finally:
            gate.set()
        key = finish(lambda: self.jobs.request([3, 4], scene="A"))["revision"]
        self.capture.assert_called_once()
        for ids, scene in [([5], "A"), ([3, 4], "B")]:
            other = finish(partial(self.jobs.request, ids, scene=scene))
            self.assertNotEqual(other["revision"], key)
        self.assertEqual(self.capture.call_count, 3)

    def test_failure_is_retryable_and_bad_offsets_never_reexport(self):
        self.capture.side_effect = [RuntimeError("test export"), self.data]

        def query():
            return self.jobs.request([1], scene="A")

        with self.assertRaisesRegex(RuntimeError, "test export"):
            finish(query)
        key = finish(query)["revision"]
        for job, view, offset in [(key, "top", -1), (key, "x", 0), ("expired", "top", 0)]:
            with self.assertRaises(ValueError):
                self.jobs.request([], job=job, view=view, offset=offset)
        self.assertEqual(self.capture.call_count, 2)

    def test_busy_is_not_cached_and_eviction_rejects_expired_chunks(self):
        self.capture.side_effect = [{"busy": True}] + [self.data] * 5
        self.assertTrue(finish(lambda: self.jobs.request([1], scene="A"))["busy"])
        keys = []
        for i in range(1, 6):
            keys.append(finish(partial(self.jobs.request, [i], scene="A"))["revision"])
        with self.assertRaises(ValueError):
            self.jobs.request([], job=keys[0], view="front")
        self.assertTrue(self.jobs.request([], job=keys[-1], view="front")["part"])
