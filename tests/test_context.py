import unittest
from unittest.mock import patch

from PIL import Image

from context import Mark, Sheet, export, make_context


class Context(unittest.TestCase):
    def setUp(self):
        self.frame = {
            "ids": Image.new("I;16", (100, 100), 1),
            "shade": Image.new("L", (100, 100), 128),
            "depth": Image.new("I;16", (100, 100), 32768),
        }
        self.data = {
            "size": 100,
            "center": [0, 0, 0],
            "span": 10,
            "objects": [{"name": "part"}],
            "views": {"front": self.frame},
            "chosen": [1],
            "version": "a",
        }

    def test_region_metadata_and_surface(self):
        result = make_context(
            self.data,
            Sheet(
                version="a",
                marks=[Mark(view="front", coords=[0.2, 0.2, 0.8, 0.8])],
                selected=["part"],
            ),
        )
        self.assertEqual(result["marks"][0]["objects"], ["part"])
        self.assertAlmostEqual(result["marks"][0]["world"][1], 0, places=3)
        self.assertEqual(list(result["images"]), ["front", "detail-1"])

    def test_hole_has_no_fictional_depth(self):
        self.frame["ids"].putpixel((50, 50), 0)
        result = make_context(
            self.data, Sheet(version="a", marks=[Mark(view="front", coords=[0.5, 0.5])])
        )
        self.assertIsNone(result["marks"][0]["world"])

    def test_stale(self):
        with (
            patch("context.capture", return_value=self.data),
            self.assertRaisesRegex(ValueError, "过期"),
        ):
            export(Sheet(version="b"))

    def test_invalid_reference(self):
        from context import load_review

        with self.assertRaises(ValueError):
            load_review("../no")
