"""Data communication engine: framing, error control, line coding, IPv4.

Pure Python (3.10+), standard library only. Every function returns plain
JSON-ready data including step-by-step detail so the frontend can visualise
*why* each result looks the way it does.
"""
import ipaddress


class ValidationError(ValueError):
    pass


def _bits(value, field="Data", max_len=256):
    text = str(value or "").replace(" ", "").strip()
    if not text:
        raise ValidationError(f"{field} cannot be empty.")
    if any(c not in "01" for c in text):
        raise ValidationError(f"{field} must contain only 0 and 1.")
    if len(text) > max_len:
        raise ValidationError(f"{field} is too long (max {max_len} bits).")
    return text


def _int(value, field, low, high):
    if isinstance(value, bool) or value is None:
        raise ValidationError(f"{field} must be a whole number.")
    if isinstance(value, float) and not value.is_integer():
        raise ValidationError(f"{field} must be a whole number.")
    try:
        number = int(value)
    except (TypeError, ValueError):
        raise ValidationError(f"{field} must be a whole number.")
    if isinstance(value, str) and value.strip() not in (str(number), f"+{number}"):
        raise ValidationError(f"{field} must be a whole number.")
    if not low <= number <= high:
        raise ValidationError(f"{field} must be between {low} and {high}.")
    return number


# ---------------------------------------------------------------- framing

def char_stuffing(payload):
    data = str(payload.get("data") or "")
    start = str(payload.get("start") or "S")
    end = str(payload.get("end") or "E")
    if not data:
        raise ValidationError("Enter some data to stuff.")
    if len(data) > 200:
        raise ValidationError("Data is too long (max 200 characters).")
    if len(start) != 1 or len(end) != 1:
        raise ValidationError("Start and end flags must be single characters.")
    if start == end:
        raise ValidationError("Start and end flags must be different characters.")

    cells = [{"char": start, "kind": "flag", "note": "Start flag"}]
    steps = [f"Begin the frame with the start flag '{start}'."]
    for char in data:
        if char in (start, end):
            cells.append({"char": char, "kind": "stuffed", "note": f"Extra '{char}' stuffed so it is not read as a flag"})
            cells.append({"char": char, "kind": "data", "note": "Original data character"})
            steps.append(f"'{char}' looks like a flag, so it is doubled.")
        else:
            cells.append({"char": char, "kind": "data", "note": "Data"})
    cells.append({"char": end, "kind": "flag", "note": "End flag"})
    steps.append(f"Close the frame with the end flag '{end}'.")
    frame = "".join(c["char"] for c in cells)

    destuffed = char_destuff(frame, start, end)
    return {
        "frame": frame,
        "cells": cells,
        "steps": steps,
        "destuffed": destuffed,
        "round_trip_ok": destuffed == data,
        "summary": f"Character stuffing: {data} -> {frame} (flags {start}/{end}); de-stuffing returns {destuffed}.",
    }


def char_destuff(frame, start, end):
    if len(frame) < 2 or frame[0] != start or frame[-1] != end:
        raise ValidationError("Frame must begin with the start flag and end with the end flag.")
    body = frame[1:-1]
    out = []
    i = 0
    while i < len(body):
        if body[i] in (start, end):
            if i + 1 < len(body) and body[i + 1] == body[i]:
                out.append(body[i])
                i += 2
            else:
                raise ValidationError(
                    f"A single '{body[i]}' inside the frame is not valid stuffed data."
                )
        else:
            out.append(body[i])
            i += 1
    return "".join(out)


def bit_stuffing(payload):
    data = _bits(payload.get("data"))
    flag = _bits(payload.get("flag") or "01111110", "Flag", 32)
    if len(flag) < 4 or flag[0] != "0" or flag[-1] != "0" or set(flag[1:-1]) != {"1"}:
        raise ValidationError(
            "Flag must look like 01111110: a 0, then only 1s, then a 0. "
            "Other flag shapes cannot be protected by bit stuffing."
        )
    ones_in_flag = flag.count("1")
    stuff_after = ones_in_flag - 1

    cells = [{"char": c, "kind": "flag", "note": "Flag"} for c in flag]
    steps = [f"Open with flag {flag}. A 0 is stuffed after every {stuff_after} consecutive 1s."]
    count = 0
    stuffed_positions = []
    for bit in data:
        cells.append({"char": bit, "kind": "data", "note": "Data bit"})
        count = count + 1 if bit == "1" else 0
        if count == stuff_after:
            cells.append({"char": "0", "kind": "stuffed", "note": f"Stuffed 0 after {stuff_after} ones"})
            stuffed_positions.append(len(cells) - 1)
            steps.append(f"{stuff_after} ones in a row: stuff a 0 so the flag pattern cannot appear in data.")
            count = 0
    cells.extend({"char": c, "kind": "flag", "note": "Flag"} for c in flag)
    steps.append(f"Close with flag {flag}.")
    frame = "".join(c["char"] for c in cells)
    destuffed = bit_destuff(frame, flag)
    return {
        "frame": frame,
        "cells": cells,
        "steps": steps,
        "stuff_after": stuff_after,
        "stuffed_count": len(stuffed_positions),
        "destuffed": destuffed,
        "round_trip_ok": destuffed == data,
        "summary": f"Bit stuffing: {data} -> {frame} ({len(stuffed_positions)} stuffed 0s); de-stuffing returns {destuffed}.",
    }


def bit_destuff(frame, flag):
    if not frame.startswith(flag) or not frame.endswith(flag) or len(frame) < 2 * len(flag):
        raise ValidationError("Frame must begin and end with the flag.")
    body = frame[len(flag):-len(flag)]
    stuff_after = flag.count("1") - 1
    out = []
    count = 0
    i = 0
    while i < len(body):
        bit = body[i]
        out.append(bit)
        count = count + 1 if bit == "1" else 0
        i += 1
        if count == stuff_after:
            if i >= len(body) or body[i] != "0":
                raise ValidationError("Invalid stuffed frame: expected a stuffed 0.")
            i += 1  # drop the stuffed 0
            count = 0
    return "".join(out)


# ------------------------------------------------------------ error control

def parity(payload):
    data = _bits(payload.get("data"))
    ones = data.count("1")
    even_bit = "1" if ones % 2 else "0"
    odd_bit = "0" if ones % 2 else "1"
    return {
        "data": data,
        "ones": ones,
        "even": {"parity_bit": even_bit, "codeword": data + even_bit},
        "odd": {"parity_bit": odd_bit, "codeword": data + odd_bit},
        "steps": [
            f"Count the 1s in {data}: there are {ones}.",
            f"Even parity needs an even total, so append {even_bit}.",
            f"Odd parity needs an odd total, so append {odd_bit}.",
            "Parity detects any odd number of flipped bits, but cannot say where the error is.",
        ],
        "summary": f"Parity: {data} has {ones} ones; even codeword {data + even_bit}, odd codeword {data + odd_bit}.",
    }


def _crc_remainder(dividend, generator):
    work = list(dividend)
    steps = []
    for i in range(len(dividend) - len(generator) + 1):
        if work[i] == "1":
            before = "".join(work)
            for j, bit in enumerate(generator):
                work[i + j] = str(int(work[i + j]) ^ int(bit))
            steps.append({"position": i, "before": before, "after": "".join(work)})
    return "".join(work[-(len(generator) - 1):]), steps


def crc(payload):
    data = _bits(payload.get("data"))
    generator = _bits(payload.get("generator") or "10011", "Generator", 32)
    if len(generator) < 2 or generator[0] != "1" or generator[-1] != "1":
        raise ValidationError("Generator must start and end with 1, e.g. 10011.")
    degree = len(generator) - 1
    remainder, steps = _crc_remainder(data + "0" * degree, generator)
    codeword = data + remainder

    flip = payload.get("flip")
    received = codeword
    syndrome = "0" * degree
    error_detected = False
    if flip not in (None, "", 0):
        flip = _int(flip, "Flip position", 1, len(codeword))
        received = list(codeword)
        received[flip - 1] = "1" if received[flip - 1] == "0" else "0"
        received = "".join(received)
        syndrome, _ = _crc_remainder(received, generator)
        error_detected = set(syndrome) != {"0"}
    else:
        flip = None

    return {
        "data": data,
        "generator": generator,
        "degree": degree,
        "remainder": remainder,
        "codeword": codeword,
        "steps": steps,
        "received": received,
        "flip": flip,
        "syndrome": syndrome,
        "error_detected": error_detected,
        "summary": (
            f"CRC: {data} / {generator} leaves remainder {remainder}; codeword {codeword}."
            + (f" Flipping bit {flip} gives syndrome {syndrome}, so the error is detected."
               if flip else "")
        ),
    }


def _is_power_of_two(n):
    return n & (n - 1) == 0


def _hamming_parity_count(data_len):
    r = 0
    while (1 << r) < data_len + r + 1:
        r += 1
    return r


def hamming_encode(data, parity_type="even"):
    r = _hamming_parity_count(len(data))
    total = len(data) + r
    code = ["0"] * (total + 1)  # 1-indexed
    data_iter = iter(data)
    positions = []
    for pos in range(1, total + 1):
        if _is_power_of_two(pos):
            positions.append({"position": pos, "kind": "parity", "value": None,
                              "covers": [q for q in range(1, total + 1) if q & pos]})
        else:
            value = next(data_iter)
            code[pos] = value
            positions.append({"position": pos, "kind": "data", "value": value, "covers": []})
    for entry in positions:
        if entry["kind"] != "parity":
            continue
        pos = entry["position"]
        ones = sum(1 for q in entry["covers"] if q != pos and code[q] == "1")
        if parity_type == "even":
            code[pos] = "1" if ones % 2 else "0"
        else:
            code[pos] = "0" if ones % 2 else "1"
        entry["value"] = code[pos]
        entry["ones_covered"] = ones
    return "".join(code[1:]), positions, r


def hamming_syndrome(codeword, parity_type="even"):
    syndrome = 0
    checks = []
    pos = 1
    while pos <= len(codeword):
        covers = [q for q in range(1, len(codeword) + 1) if q & pos]
        ones = sum(1 for q in covers if codeword[q - 1] == "1")
        ok = (ones % 2 == 0) if parity_type == "even" else (ones % 2 == 1)
        checks.append({"parity_position": pos, "covers": covers, "ones": ones, "ok": ok})
        if not ok:
            syndrome += pos
        pos <<= 1
    return syndrome, checks


def hamming(payload):
    data = _bits(payload.get("data"), max_len=64)
    parity_type = str(payload.get("parity") or "even").lower()
    if parity_type not in ("even", "odd"):
        raise ValidationError("Parity must be even or odd.")
    codeword, positions, r = hamming_encode(data, parity_type)

    flip = payload.get("flip")
    received = codeword
    syndrome, checks = 0, []
    corrected = codeword
    if flip not in (None, "", 0):
        flip = _int(flip, "Flip position", 1, len(codeword))
        received = list(codeword)
        received[flip - 1] = "1" if received[flip - 1] == "0" else "0"
        received = "".join(received)
        syndrome, checks = hamming_syndrome(received, parity_type)
        if syndrome:
            fixed = list(received)
            fixed[syndrome - 1] = "1" if fixed[syndrome - 1] == "0" else "0"
            corrected = "".join(fixed)
    else:
        flip = None
        syndrome, checks = hamming_syndrome(codeword, parity_type)

    extracted = "".join(
        corrected[pos - 1] for pos in range(1, len(corrected) + 1)
        if not _is_power_of_two(pos)
    )
    return {
        "data": data,
        "parity": parity_type,
        "parity_bits": r,
        "codeword": codeword,
        "positions": positions,
        "received": received,
        "flip": flip,
        "syndrome": syndrome,
        "checks": checks,
        "corrected": corrected,
        "extracted": extracted,
        "summary": (
            f"Hamming ({parity_type}): {data} -> {codeword} with {r} parity bits."
            + (f" Flipping bit {flip} gives syndrome {syndrome}, so bit {syndrome} is corrected back."
               if flip else "")
        ),
    }


# -------------------------------------------------------------- line coding

def line_coding(payload):
    bits = _bits(payload.get("data"), max_len=64)

    def nrz_l():
        return [1 if b == "1" else -1 for b in bits for _ in range(2)]

    def nrz_i():
        level, out = -1, []
        for b in bits:
            if b == "1":
                level = -level
            out.extend([level, level])
        return out

    def manchester():
        out = []
        for b in bits:
            out.extend([1, -1] if b == "1" else [-1, 1])
        return out

    def diff_manchester():
        level, out = -1, []
        for b in bits:
            if b == "0":
                level = -level
            first = level
            level = -level
            out.extend([first, level])
        return out

    def ami():
        sign, out = 1, []
        for b in bits:
            if b == "1":
                out.extend([sign, sign])
                sign = -sign
            else:
                out.extend([0, 0])
        return out

    schemes = [
        {"id": "nrz_l", "name": "NRZ-L", "rule": "1 = high, 0 = low for the whole bit.",
         "levels": nrz_l()},
        {"id": "nrz_i", "name": "NRZ-I", "rule": "A 1 flips the level; a 0 keeps it. Starts low.",
         "levels": nrz_i()},
        {"id": "manchester", "name": "Manchester",
         "rule": "1 = high to low, 0 = low to high, transition in the middle of every bit.",
         "levels": manchester()},
        {"id": "diff_manchester", "name": "Differential Manchester",
         "rule": "Always a mid-bit transition; a 0 also transitions at the start.",
         "levels": diff_manchester()},
        {"id": "ami", "name": "AMI",
         "rule": "0 = no signal; 1s alternate between positive and negative pulses.",
         "levels": ami()},
    ]
    return {
        "bits": bits,
        "schemes": schemes,
        "summary": f"Line coding for {bits}: NRZ-L, NRZ-I, Manchester, Differential Manchester and AMI waveforms.",
    }


# -------------------------------------------------------------------- IPv4

def ipv4(payload):
    raw = str(payload.get("ip") or "").strip()
    prefix = _int(payload.get("prefix", 24), "Prefix length", 0, 32)
    try:
        address = ipaddress.IPv4Address(raw)
    except ValueError:
        raise ValidationError("Enter a valid IPv4 address, e.g. 192.168.10.10.")
    network = ipaddress.IPv4Network(f"{raw}/{prefix}", strict=False)
    total = network.num_addresses
    usable = max(total - 2, 0) if prefix <= 30 else (2 if prefix == 31 else 1)
    first_octet = int(str(address).split(".")[0])
    if first_octet <= 127:
        ip_class = "A"
    elif first_octet <= 191:
        ip_class = "B"
    elif first_octet <= 223:
        ip_class = "C"
    elif first_octet <= 239:
        ip_class = "D (multicast)"
    else:
        ip_class = "E (reserved)"

    def binary(value):
        return ".".join(f"{int(part):08b}" for part in str(value).split("."))

    subnets = []
    split = payload.get("split")
    if split not in (None, "", 0):
        split = _int(split, "Split prefix", prefix, 32)
        if split > prefix:
            count = 1 << (split - prefix)
            if count > 64:
                raise ValidationError("That split makes too many subnets to list (max 64).")
            for sub in network.subnets(new_prefix=split):
                subnets.append({
                    "network": str(sub.network_address),
                    "cidr": str(sub),
                    "broadcast": str(sub.broadcast_address),
                    "hosts": max(sub.num_addresses - 2, 0) if split <= 30 else sub.num_addresses,
                })
    else:
        split = None

    if prefix <= 30:
        first_host = str(network.network_address + 1)
        last_host = str(network.broadcast_address - 1)
    elif prefix == 31:
        first_host = str(network.network_address)
        last_host = str(network.broadcast_address)
    else:
        first_host = last_host = str(address)
    # RFC 1918 private ranges only; ipaddress.is_private also flags
    # documentation/reserved ranges, which would mislabel them here.
    private_networks = [
        ipaddress.IPv4Network("10.0.0.0/8"),
        ipaddress.IPv4Network("172.16.0.0/12"),
        ipaddress.IPv4Network("192.168.0.0/16"),
    ]
    is_private = any(address in net for net in private_networks)
    return {
        "ip": str(address),
        "prefix": prefix,
        "binary_ip": binary(address),
        "netmask": str(network.netmask),
        "binary_mask": binary(network.netmask),
        "wildcard": str(network.hostmask),
        "network": str(network.network_address),
        "binary_network": binary(network.network_address),
        "broadcast": str(network.broadcast_address),
        "binary_broadcast": binary(network.broadcast_address),
        "first_host": first_host,
        "last_host": last_host,
        "total_addresses": total,
        "usable_hosts": usable,
        "ip_class": ip_class,
        "is_private": is_private,
        "is_loopback": address.is_loopback,
        "split": split,
        "subnets": subnets,
        "summary": (
            f"{address}/{prefix}: network {network.network_address}, broadcast "
            f"{network.broadcast_address}, mask {network.netmask}, {usable} usable hosts, class {ip_class}."
        ),
    }


# ------------------------------------------------------------------ journey

def journey(payload):
    message = str(payload.get("message") or "")
    if not message:
        raise ValidationError("Type a short message to send.")
    if len(message) > 12:
        raise ValidationError("Keep the message to 12 characters so every stage stays readable.")
    if any(ord(c) > 127 for c in message):
        raise ValidationError("Use plain English letters, digits or symbols for this demo.")

    byte_rows = []
    codewords = []
    for char in message:
        data_bits = f"{ord(char):08b}"
        codeword, _, _ = hamming_encode(data_bits, "even")
        byte_rows.append({"char": char, "ascii": ord(char), "data_bits": data_bits,
                          "codeword": codeword})
        codewords.append(codeword)
    joined = "".join(codewords)
    framed = bit_stuffing({"data": joined, "flag": "01111110"})["frame"]
    levels = line_coding({"data": framed[:64]})["schemes"][2]["levels"]

    flip = payload.get("flip")
    received = joined
    if flip not in (None, "", 0):
        flip = _int(flip, "Flip position", 1, len(joined))
        received = list(joined)
        received[flip - 1] = "1" if received[flip - 1] == "0" else "0"
        received = "".join(received)
    else:
        flip = None

    corrected_parts = []
    syndromes = []
    width = len(codewords[0])
    for i in range(0, len(received), width):
        chunk = received[i:i + width]
        syndrome, _ = hamming_syndrome(chunk, "even")
        syndromes.append(syndrome)
        if syndrome:
            chunk = list(chunk)
            chunk[syndrome - 1] = "1" if chunk[syndrome - 1] == "0" else "0"
            chunk = "".join(chunk)
        corrected_parts.append(chunk)
    corrected = "".join(corrected_parts)
    decoded_chars = []
    for i in range(0, len(corrected), width):
        chunk = corrected[i:i + width]
        data_bits = "".join(
            chunk[pos - 1] for pos in range(1, width + 1) if not _is_power_of_two(pos)
        )
        decoded_chars.append(chr(int(data_bits, 2)))
    decoded = "".join(decoded_chars)

    stages = [
        {"title": "1. Sender message", "detail": f'"{message}" — {len(message)} character(s).',
         "value": message},
        {"title": "2. Convert to bits (ASCII)",
         "detail": "Each character becomes 8 bits.",
         "value": " ".join(row["data_bits"] for row in byte_rows)},
        {"title": "3. Add Hamming parity",
         "detail": "4 parity bits per byte, so one flipped bit per byte can be corrected.",
         "value": " ".join(codewords)},
        {"title": "4. Frame it (bit stuffing)",
         "detail": "Flag 01111110 at both ends; a 0 is stuffed after five 1s.",
         "value": framed},
        {"title": "5. Send as Manchester signal",
         "detail": "Every bit becomes a high-low or low-high transition on the wire.",
         "value": "".join("H" if lv > 0 else "L" for lv in levels) + ("…" if len(framed) > 64 else "")},
        {"title": "6. Noisy channel",
         "detail": (f"Bit {flip} of the protected data was flipped by noise."
                    if flip else "No noise this time. Pick a flip position to damage one bit."),
         "value": received},
        {"title": "7. Receiver checks Hamming parity",
         "detail": ("Syndrome " + ", ".join(str(s) for s in syndromes) +
                    (" — the error position is found and corrected." if any(syndromes)
                     else " — all zero, nothing to correct.")),
         "value": corrected},
        {"title": "8. Decoded message",
         "detail": "Parity bits removed, bytes converted back to characters.",
         "value": decoded},
    ]
    return {
        "message": message,
        "bytes": byte_rows,
        "codewords": codewords,
        "joined": joined,
        "framed": framed,
        "levels": levels,
        "flip": flip,
        "received": received,
        "syndromes": syndromes,
        "corrected": corrected,
        "decoded": decoded,
        "recovered": decoded == message,
        "stages": stages,
        "summary": (
            f'Journey: "{message}" sent with Hamming + bit stuffing + Manchester; '
            + (f"bit {flip} flipped in the channel and corrected; " if flip else "no noise; ")
            + f'receiver decoded "{decoded}".'
        ),
    }


MODULES = {
    "char_stuffing": char_stuffing,
    "bit_stuffing": bit_stuffing,
    "parity": parity,
    "crc": crc,
    "hamming": hamming,
    "line_coding": line_coding,
    "ipv4": ipv4,
    "journey": journey,
}


def compute(payload):
    if not isinstance(payload, dict):
        raise ValidationError("Request body must be a JSON object.")
    module = str(payload.get("module") or "")
    if module not in MODULES:
        raise ValidationError(f"Unknown module: {module}")
    result = MODULES[module](payload)
    result["module"] = module
    return result
