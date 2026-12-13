import unittest
from unittest.mock import patch

from review import box_pixels, evaluate, unproject


class Projection(unittest.TestCase):
    def test_right_looks_from_positive_x(self):
        self.assertEqual(unproject("right", [0, 0, 0], 8, 0.75, 0.25, 0.25), [2, 2, 2])

    def test_front_looks_from_negative_y(self):
        self.assertEqual(unproject("front", [0, 0, 0], 8, 0.75, 0.25, 0.25), [2, -2, 2])

    def test_isometric_depth_moves_along_all_three_axes(self):
        point = unproject("isometric", [0, 0, 0], 4, 0.5, 0.5, 0.25)
        self.assertEqual(point, [0.5773503, -0.5773503, 0.5773503])

    def test_top_center_offset(self):
        self.assertEqual(unproject("top", [1, 2, 3], 8, 0.75, 0.25, 0.25), [3, 4, 5])

    def test_inverted_rectangle(self):
        self.assertEqual(box_pixels([0.75, 0.75, 0.25, 0.25], 100), (25, 25, 75, 75))

    def test_reject_outside(self):
        with self.assertRaises(ValueError):
            box_pixels([-0.1, 0.5], 100)

    def test_last_pixel(self):
        self.assertEqual(box_pixels([1, 1], 100), (99, 99, 100, 100))


class CaptureOutput(unittest.TestCase):
    @patch("review.command", return_value='GPU log\nBV_RESULT={"frame":1}\nlog')
    def test_capture_with_blender_logs(self, command):
        self.assertEqual(evaluate({}), {"frame": 1})
