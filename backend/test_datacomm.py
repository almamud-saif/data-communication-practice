"""Tests for the data communication engine. Run: python -m unittest discover backend"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from datacomm import ValidationError, compute  # noqa: E402


class TestModules(unittest.TestCase):
    def test_char_stuffing_round_trip(self):
        r = compute({"module": "char_stuffing", "data": "A SBEC", "start": "S", "end": "E"})
        self.assertEqual(r["frame"], "SA SSBEECE")
        self.assertTrue(r["round_trip_ok"])
        self.assertEqual(r["destuffed"], "A SBEC")

    def test_bit_stuffing_textbook(self):
        r = compute({"module": "bit_stuffing", "data": "011111101111110",
                     "flag": "01111110"})
        self.assertEqual(r["frame"], "01111110" + "01111101011111010" + "01111110")
        self.assertTrue(r["round_trip_ok"])

    def test_parity(self):
        r = compute({"module": "parity", "data": "1011001"})
        self.assertEqual(r["ones"], 4)
        self.assertEqual(r["even"]["codeword"], "10110010")
        self.assertEqual(r["odd"]["codeword"], "10110011")

    def test_crc_textbook(self):
        # Classic example: 1101011111 / 10011 -> remainder 1110... use known:
        # data 100100, generator 1101 -> remainder 001, codeword 100100001
        r = compute({"module": "crc", "data": "100100", "generator": "1101"})
        self.assertEqual(r["remainder"], "001")
        self.assertEqual(r["codeword"], "100100001")
        bad = compute({"module": "crc", "data": "100100", "generator": "1101", "flip": 2})
        self.assertTrue(bad["error_detected"])

    def test_hamming_encode_and_correct(self):
        r = compute({"module": "hamming", "data": "1011", "parity": "even"})
        self.assertEqual(r["codeword"], "0110011")
        bad = compute({"module": "hamming", "data": "1011", "parity": "even", "flip": 5})
        self.assertEqual(bad["syndrome"], 5)
        self.assertEqual(bad["corrected"], "0110011")
        self.assertEqual(bad["extracted"], "1011")

    def test_hamming_odd(self):
        r = compute({"module": "hamming", "data": "1011", "parity": "odd", "flip": 1})
        self.assertEqual(r["syndrome"], 1)
        self.assertEqual(r["extracted"], "1011")

    def test_line_coding_manchester(self):
        r = compute({"module": "line_coding", "data": "10"})
        schemes = {s["id"]: s["levels"] for s in r["schemes"]}
        self.assertEqual(schemes["manchester"], [1, -1, -1, 1])
        self.assertEqual(schemes["nrz_l"], [1, 1, -1, -1])
        self.assertEqual(schemes["ami"], [1, 1, 0, 0])

    def test_ipv4_subnet(self):
        r = compute({"module": "ipv4", "ip": "192.168.10.10", "prefix": 24, "split": 26})
        self.assertEqual(r["network"], "192.168.10.0")
        self.assertEqual(r["broadcast"], "192.168.10.255")
        self.assertEqual(r["usable_hosts"], 254)
        self.assertEqual(r["ip_class"], "C")
        self.assertTrue(r["is_private"])
        self.assertEqual(len(r["subnets"]), 4)

    def test_journey_recovers_from_noise(self):
        r = compute({"module": "journey", "message": "Hi", "flip": 7})
        self.assertTrue(r["recovered"])
        self.assertEqual(r["decoded"], "Hi")
        self.assertIn(7, r["syndromes"])

    def test_validation(self):
        with self.assertRaises(ValidationError):
            compute({"module": "crc", "data": "102", "generator": "1101"})
        with self.assertRaises(ValidationError):
            compute({"module": "ipv4", "ip": "999.1.1.1", "prefix": 24})
        with self.assertRaises(ValidationError):
            compute({"module": "nope"})


if __name__ == "__main__":
    unittest.main()


class TestEdgeCases(unittest.TestCase):
    def test_ipv4_extreme_prefixes_do_not_hang(self):
        r = compute({"module": "ipv4", "ip": "10.0.0.5", "prefix": 0})
        self.assertEqual(r["network"], "0.0.0.0")
        self.assertEqual(r["usable_hosts"], 4294967294)
        r31 = compute({"module": "ipv4", "ip": "192.168.1.0", "prefix": 31})
        self.assertEqual(r31["usable_hosts"], 2)
        r32 = compute({"module": "ipv4", "ip": "192.168.1.7", "prefix": 32})
        self.assertEqual(r32["first_host"], "192.168.1.7")
        self.assertEqual(r32["last_host"], "192.168.1.7")

    def test_documentation_ip_is_not_labelled_private(self):
        r = compute({"module": "ipv4", "ip": "192.0.2.10", "prefix": 24})
        self.assertFalse(r["is_private"])
        r2 = compute({"module": "ipv4", "ip": "172.20.1.1", "prefix": 16})
        self.assertTrue(r2["is_private"])

    def test_unsafe_flag_rejected(self):
        with self.assertRaises(ValidationError):
            compute({"module": "bit_stuffing", "data": "101", "flag": "01010"})

    def test_float_prefix_rejected(self):
        with self.assertRaises(ValidationError):
            compute({"module": "ipv4", "ip": "192.168.1.1", "prefix": 24.5})

    def test_hamming_single_data_bit(self):
        r = compute({"module": "hamming", "data": "1", "parity": "even", "flip": 2})
        self.assertEqual(r["syndrome"], 2)
        self.assertEqual(r["extracted"], "1")

    def test_crc_detects_every_single_flip(self):
        base = compute({"module": "crc", "data": "1101011111", "generator": "10011"})
        for pos in range(1, len(base["codeword"]) + 1):
            r = compute({"module": "crc", "data": "1101011111",
                         "generator": "10011", "flip": pos})
            self.assertTrue(r["error_detected"], f"flip at {pos} not detected")

    def test_journey_recovers_every_single_flip(self):
        base = compute({"module": "journey", "message": "OK"})
        for pos in range(1, len(base["joined"]) + 1):
            r = compute({"module": "journey", "message": "OK", "flip": pos})
            self.assertTrue(r["recovered"], f"flip at {pos} not recovered")

    def test_same_char_flags_rejected(self):
        with self.assertRaises(ValidationError):
            compute({"module": "char_stuffing", "data": "ABC",
                     "start": "S", "end": "S"})
