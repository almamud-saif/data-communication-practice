/* Data communication engine, JavaScript port of backend/datacomm.py.
 *
 * Developed by Md. Al Mamud.
 *
 * Faithful port of the Python engine (framing, error control, line coding,
 * IPv4, sender-to-receiver journey) so the live GitHub Pages version runs
 * fully in the browser with no backend. Same inputs, same outputs, same
 * validation messages. The Python backend stays in the repo for local use
 * (START-DATACOMM.bat).
 */
(function (global) {
  "use strict";

  function ValidationError(message) {
    var err = new Error(message);
    err.name = "ValidationError";
    return err;
  }

  function pyStr(value) {
    if (value === null || value === undefined) return "";
    if (typeof value === "boolean") return value ? "True" : "False";
    return String(value);
  }

  function bits(value, field, maxLen) {
    if (field === undefined) field = "Data";
    if (maxLen === undefined) maxLen = 256;
    var text = pyStr(value || "").split(" ").join("").trim();
    if (!text) throw ValidationError(field + " cannot be empty.");
    if (/[^01]/.test(text)) throw ValidationError(field + " must contain only 0 and 1.");
    if (text.length > maxLen) {
      throw ValidationError(field + " is too long (max " + maxLen + " bits).");
    }
    return text;
  }

  function asInt(value, field, low, high) {
    if (typeof value === "boolean" || value === null || value === undefined) {
      throw ValidationError(field + " must be a whole number.");
    }
    var number;
    if (typeof value === "number") {
      if (!isFinite(value) || Math.floor(value) !== value) {
        throw ValidationError(field + " must be a whole number.");
      }
      number = value;
    } else if (typeof value === "string") {
      var text = value.trim();
      if (!/^[+-]?\d+$/.test(text)) {
        throw ValidationError(field + " must be a whole number.");
      }
      number = parseInt(text, 10);
      if (text !== String(number) && text !== "+" + number) {
        throw ValidationError(field + " must be a whole number.");
      }
    } else {
      throw ValidationError(field + " must be a whole number.");
    }
    if (!(number >= low && number <= high)) {
      throw ValidationError(field + " must be between " + low + " and " + high + ".");
    }
    return number;
  }

  function countOnes(text) {
    return (text.match(/1/g) || []).length;
  }
  function flipBit(text, index) {
    var chars = text.split("");
    chars[index] = chars[index] === "0" ? "1" : "0";
    return chars.join("");
  }
  function hasFlip(flip) {
    return flip !== null && flip !== undefined && flip !== "" && flip !== 0;
  }

  /* -------------------------------------------------------------- framing */

  function charDestuff(frame, start, end) {
    if (frame.length < 2 || frame[0] !== start || frame[frame.length - 1] !== end) {
      throw ValidationError("Frame must begin with the start flag and end with the end flag.");
    }
    var body = frame.slice(1, -1);
    var out = "";
    var i = 0;
    while (i < body.length) {
      if (body[i] === start || body[i] === end) {
        if (i + 1 < body.length && body[i + 1] === body[i]) {
          out += body[i];
          i += 2;
        } else {
          throw ValidationError(
            "A single '" + body[i] + "' inside the frame is not valid stuffed data.");
        }
      } else {
        out += body[i];
        i += 1;
      }
    }
    return out;
  }

  function charStuffing(payload) {
    var data = pyStr(payload.data || "");
    var start = pyStr(payload.start || "S");
    var end = pyStr(payload.end || "E");
    if (!data) throw ValidationError("Enter some data to stuff.");
    if (data.length > 200) throw ValidationError("Data is too long (max 200 characters).");
    if (start.length !== 1 || end.length !== 1) {
      throw ValidationError("Start and end flags must be single characters.");
    }
    if (start === end) {
      throw ValidationError("Start and end flags must be different characters.");
    }
    var cells = [{ char: start, kind: "flag", note: "Start flag" }];
    var steps = ["Begin the frame with the start flag '" + start + "'."];
    data.split("").forEach(function (char) {
      if (char === start || char === end) {
        cells.push({ char: char, kind: "stuffed", note: "Extra '" + char + "' stuffed so it is not read as a flag" });
        cells.push({ char: char, kind: "data", note: "Original data character" });
        steps.push("'" + char + "' looks like a flag, so it is doubled.");
      } else {
        cells.push({ char: char, kind: "data", note: "Data" });
      }
    });
    cells.push({ char: end, kind: "flag", note: "End flag" });
    steps.push("Close the frame with the end flag '" + end + "'.");
    var frame = cells.map(function (c) { return c.char; }).join("");
    var destuffed = charDestuff(frame, start, end);
    return {
      frame: frame,
      cells: cells,
      steps: steps,
      destuffed: destuffed,
      round_trip_ok: destuffed === data,
      summary: "Character stuffing: " + data + " -> " + frame + " (flags " + start + "/" + end +
        "); de-stuffing returns " + destuffed + ".",
    };
  }

  function bitDestuff(frame, flag) {
    if (frame.indexOf(flag) !== 0 || frame.slice(-flag.length) !== flag ||
        frame.length < 2 * flag.length) {
      throw ValidationError("Frame must begin and end with the flag.");
    }
    var body = frame.slice(flag.length, frame.length - flag.length);
    var stuffAfter = countOnes(flag) - 1;
    var out = "";
    var count = 0;
    var i = 0;
    while (i < body.length) {
      var bit = body[i];
      out += bit;
      count = bit === "1" ? count + 1 : 0;
      i += 1;
      if (count === stuffAfter) {
        if (i >= body.length || body[i] !== "0") {
          throw ValidationError("Invalid stuffed frame: expected a stuffed 0.");
        }
        i += 1;
        count = 0;
      }
    }
    return out;
  }

  function bitStuffing(payload) {
    var data = bits(payload.data);
    var flag = bits(payload.flag || "01111110", "Flag", 32);
    var middle = flag.slice(1, -1);
    if (flag.length < 4 || flag[0] !== "0" || flag[flag.length - 1] !== "0" ||
        !/^1+$/.test(middle)) {
      throw ValidationError(
        "Flag must look like 01111110: a 0, then only 1s, then a 0. " +
        "Other flag shapes cannot be protected by bit stuffing.");
    }
    var stuffAfter = countOnes(flag) - 1;
    var cells = flag.split("").map(function (c) {
      return { char: c, kind: "flag", note: "Flag" };
    });
    var steps = ["Open with flag " + flag + ". A 0 is stuffed after every " +
      stuffAfter + " consecutive 1s."];
    var count = 0;
    var stuffedPositions = [];
    data.split("").forEach(function (bit) {
      cells.push({ char: bit, kind: "data", note: "Data bit" });
      count = bit === "1" ? count + 1 : 0;
      if (count === stuffAfter) {
        cells.push({ char: "0", kind: "stuffed", note: "Stuffed 0 after " + stuffAfter + " ones" });
        stuffedPositions.push(cells.length - 1);
        steps.push(stuffAfter + " ones in a row: stuff a 0 so the flag pattern cannot appear in data.");
        count = 0;
      }
    });
    flag.split("").forEach(function (c) {
      cells.push({ char: c, kind: "flag", note: "Flag" });
    });
    steps.push("Close with flag " + flag + ".");
    var frame = cells.map(function (c) { return c.char; }).join("");
    var destuffed = bitDestuff(frame, flag);
    return {
      frame: frame,
      cells: cells,
      steps: steps,
      stuff_after: stuffAfter,
      stuffed_count: stuffedPositions.length,
      destuffed: destuffed,
      round_trip_ok: destuffed === data,
      summary: "Bit stuffing: " + data + " -> " + frame + " (" + stuffedPositions.length +
        " stuffed 0s); de-stuffing returns " + destuffed + ".",
    };
  }

  /* ---------------------------------------------------------- error control */

  function parity(payload) {
    var data = bits(payload.data);
    var ones = countOnes(data);
    var evenBit = ones % 2 ? "1" : "0";
    var oddBit = ones % 2 ? "0" : "1";
    return {
      data: data,
      ones: ones,
      even: { parity_bit: evenBit, codeword: data + evenBit },
      odd: { parity_bit: oddBit, codeword: data + oddBit },
      steps: [
        "Count the 1s in " + data + ": there are " + ones + ".",
        "Even parity needs an even total, so append " + evenBit + ".",
        "Odd parity needs an odd total, so append " + oddBit + ".",
        "Parity detects any odd number of flipped bits, but cannot say where the error is.",
      ],
      summary: "Parity: " + data + " has " + ones + " ones; even codeword " +
        (data + evenBit) + ", odd codeword " + (data + oddBit) + ".",
    };
  }

  function crcRemainder(dividend, generator) {
    var work = dividend.split("");
    var steps = [];
    for (var i = 0; i < dividend.length - generator.length + 1; i++) {
      if (work[i] === "1") {
        var before = work.join("");
        for (var j = 0; j < generator.length; j++) {
          work[i + j] = String(Number(work[i + j]) ^ Number(generator[j]));
        }
        steps.push({ position: i, before: before, after: work.join("") });
      }
    }
    return {
      remainder: work.slice(work.length - (generator.length - 1)).join(""),
      steps: steps,
    };
  }

  function crc(payload) {
    var data = bits(payload.data);
    var generator = bits(payload.generator || "10011", "Generator", 32);
    if (generator.length < 2 || generator[0] !== "1" ||
        generator[generator.length - 1] !== "1") {
      throw ValidationError("Generator must start and end with 1, e.g. 10011.");
    }
    var degree = generator.length - 1;
    var result = crcRemainder(data + "0".repeat(degree), generator);
    var remainder = result.remainder;
    var codeword = data + remainder;
    var flip = payload.flip;
    var received = codeword;
    var syndrome = "0".repeat(degree);
    var errorDetected = false;
    if (hasFlip(flip)) {
      flip = asInt(flip, "Flip position", 1, codeword.length);
      received = flipBit(codeword, flip - 1);
      syndrome = crcRemainder(received, generator).remainder;
      errorDetected = /1/.test(syndrome);
    } else {
      flip = null;
    }
    return {
      data: data,
      generator: generator,
      degree: degree,
      remainder: remainder,
      codeword: codeword,
      steps: result.steps,
      received: received,
      flip: flip,
      syndrome: syndrome,
      error_detected: errorDetected,
      summary: "CRC: " + data + " / " + generator + " leaves remainder " + remainder +
        "; codeword " + codeword + "." +
        (flip ? " Flipping bit " + flip + " gives syndrome " + syndrome +
          ", so the error is detected." : ""),
    };
  }

  function isPowerOfTwo(n) { return (n & (n - 1)) === 0; }
  function hammingParityCount(dataLen) {
    var r = 0;
    while ((1 << r) < dataLen + r + 1) r += 1;
    return r;
  }
  function range1(total) {
    var out = [];
    for (var q = 1; q <= total; q++) out.push(q);
    return out;
  }

  function hammingEncode(data, parityType) {
    if (parityType === undefined) parityType = "even";
    var r = hammingParityCount(data.length);
    var total = data.length + r;
    var code = new Array(total + 1).fill("0");
    var dataIndex = 0;
    var positions = [];
    for (var pos = 1; pos <= total; pos++) {
      if (isPowerOfTwo(pos)) {
        positions.push({
          position: pos, kind: "parity", value: null,
          covers: range1(total).filter(function (q) { return (q & pos) !== 0; }),
        });
      } else {
        var value = data[dataIndex++];
        code[pos] = value;
        positions.push({ position: pos, kind: "data", value: value, covers: [] });
      }
    }
    positions.forEach(function (entry) {
      if (entry.kind !== "parity") return;
      var p = entry.position;
      var ones = entry.covers.filter(function (q) {
        return q !== p && code[q] === "1";
      }).length;
      if (parityType === "even") code[p] = ones % 2 ? "1" : "0";
      else code[p] = ones % 2 ? "0" : "1";
      entry.value = code[p];
      entry.ones_covered = ones;
    });
    return { codeword: code.slice(1).join(""), positions: positions, r: r };
  }

  function hammingSyndrome(codeword, parityType) {
    if (parityType === undefined) parityType = "even";
    var syndrome = 0;
    var checks = [];
    var pos = 1;
    while (pos <= codeword.length) {
      var covers = range1(codeword.length).filter(function (q) {
        return (q & pos) !== 0;
      });
      var ones = covers.filter(function (q) { return codeword[q - 1] === "1"; }).length;
      var ok = parityType === "even" ? ones % 2 === 0 : ones % 2 === 1;
      checks.push({ parity_position: pos, covers: covers, ones: ones, ok: ok });
      if (!ok) syndrome += pos;
      pos <<= 1;
    }
    return { syndrome: syndrome, checks: checks };
  }

  function hamming(payload) {
    var data = bits(payload.data, "Data", 64);
    var parityType = pyStr(payload.parity || "even").toLowerCase();
    if (parityType !== "even" && parityType !== "odd") {
      throw ValidationError("Parity must be even or odd.");
    }
    var encoded = hammingEncode(data, parityType);
    var codeword = encoded.codeword;
    var flip = payload.flip;
    var received = codeword;
    var syndrome, checks;
    var corrected = codeword;
    if (hasFlip(flip)) {
      flip = asInt(flip, "Flip position", 1, codeword.length);
      received = flipBit(codeword, flip - 1);
      var syn = hammingSyndrome(received, parityType);
      syndrome = syn.syndrome;
      checks = syn.checks;
      if (syndrome) corrected = flipBit(received, syndrome - 1);
    } else {
      flip = null;
      var syn2 = hammingSyndrome(codeword, parityType);
      syndrome = syn2.syndrome;
      checks = syn2.checks;
    }
    var extracted = "";
    for (var pos = 1; pos <= corrected.length; pos++) {
      if (!isPowerOfTwo(pos)) extracted += corrected[pos - 1];
    }
    return {
      data: data,
      parity: parityType,
      parity_bits: encoded.r,
      codeword: codeword,
      positions: encoded.positions,
      received: received,
      flip: flip,
      syndrome: syndrome,
      checks: checks,
      corrected: corrected,
      extracted: extracted,
      summary: "Hamming (" + parityType + "): " + data + " -> " + codeword +
        " with " + encoded.r + " parity bits." +
        (flip ? " Flipping bit " + flip + " gives syndrome " + syndrome +
          ", so bit " + syndrome + " is corrected back." : ""),
    };
  }

  /* ------------------------------------------------------------ line coding */

  function lineCoding(payload) {
    var bitText = bits(payload.data, "Data", 64);
    function nrzL() {
      var out = [];
      bitText.split("").forEach(function (b) {
        var level = b === "1" ? 1 : -1;
        out.push(level, level);
      });
      return out;
    }
    function nrzI() {
      var level = -1, out = [];
      bitText.split("").forEach(function (b) {
        if (b === "1") level = -level;
        out.push(level, level);
      });
      return out;
    }
    function manchester() {
      var out = [];
      bitText.split("").forEach(function (b) {
        if (b === "1") out.push(1, -1); else out.push(-1, 1);
      });
      return out;
    }
    function diffManchester() {
      var level = -1, out = [];
      bitText.split("").forEach(function (b) {
        if (b === "0") level = -level;
        var first = level;
        level = -level;
        out.push(first, level);
      });
      return out;
    }
    function ami() {
      var sign = 1, out = [];
      bitText.split("").forEach(function (b) {
        if (b === "1") {
          out.push(sign, sign);
          sign = -sign;
        } else {
          out.push(0, 0);
        }
      });
      return out;
    }
    var schemes = [
      { id: "nrz_l", name: "NRZ-L", rule: "1 = high, 0 = low for the whole bit.", levels: nrzL() },
      { id: "nrz_i", name: "NRZ-I", rule: "A 1 flips the level; a 0 keeps it. Starts low.", levels: nrzI() },
      { id: "manchester", name: "Manchester",
        rule: "1 = high to low, 0 = low to high, transition in the middle of every bit.",
        levels: manchester() },
      { id: "diff_manchester", name: "Differential Manchester",
        rule: "Always a mid-bit transition; a 0 also transitions at the start.",
        levels: diffManchester() },
      { id: "ami", name: "AMI",
        rule: "0 = no signal; 1s alternate between positive and negative pulses.",
        levels: ami() },
    ];
    return {
      bits: bitText,
      schemes: schemes,
      summary: "Line coding for " + bitText +
        ": NRZ-L, NRZ-I, Manchester, Differential Manchester and AMI waveforms.",
    };
  }

  /* ------------------------------------------------------------------ IPv4 */

  function parseIpv4(raw) {
    var parts = raw.split(".");
    if (parts.length !== 4) return null;
    var value = 0;
    for (var i = 0; i < 4; i++) {
      var part = parts[i];
      // Match Python ipaddress: decimal octets, no leading zeros (except "0").
      if (!/^\d+$/.test(part)) return null;
      if (part.length > 1 && part[0] === "0") return null;
      var octet = Number(part);
      if (octet > 255) return null;
      value = value * 256 + octet;
    }
    return value;
  }
  function ipToString(value) {
    return [24, 16, 8, 0].map(function (shift) {
      return String(Math.floor(value / Math.pow(2, shift)) % 256);
    }).join(".");
  }
  function binaryIp(value) {
    return [24, 16, 8, 0].map(function (shift) {
      var octet = Math.floor(value / Math.pow(2, shift)) % 256;
      return octet.toString(2).padStart(8, "0");
    }).join(".");
  }

  function ipv4(payload) {
    var raw = pyStr(payload.ip || "").trim();
    var prefix = asInt(payload.prefix === undefined ? 24 : payload.prefix,
      "Prefix length", 0, 32);
    var address = parseIpv4(raw);
    if (address === null) {
      throw ValidationError("Enter a valid IPv4 address, e.g. 192.168.10.10.");
    }
    var hostBits = 32 - prefix;
    var total = Math.pow(2, hostBits);
    var mask = prefix === 0 ? 0 : (4294967295 - (total - 1));
    var network = Math.floor(address / total) * total;
    var broadcast = network + total - 1;
    var usable = prefix <= 30 ? Math.max(total - 2, 0) : (prefix === 31 ? 2 : 1);
    var firstOctet = Math.floor(address / 16777216);
    var ipClass;
    if (firstOctet <= 127) ipClass = "A";
    else if (firstOctet <= 191) ipClass = "B";
    else if (firstOctet <= 223) ipClass = "C";
    else if (firstOctet <= 239) ipClass = "D (multicast)";
    else ipClass = "E (reserved)";

    var subnets = [];
    var split = payload.split;
    if (hasFlip(split)) {
      split = asInt(split, "Split prefix", prefix, 32);
      if (split > prefix) {
        var count = Math.pow(2, split - prefix);
        if (count > 64) {
          throw ValidationError("That split makes too many subnets to list (max 64).");
        }
        var subSize = Math.pow(2, 32 - split);
        for (var i = 0; i < count; i++) {
          var subNetwork = network + i * subSize;
          var subBroadcast = subNetwork + subSize - 1;
          subnets.push({
            network: ipToString(subNetwork),
            cidr: ipToString(subNetwork) + "/" + split,
            broadcast: ipToString(subBroadcast),
            hosts: split <= 30 ? Math.max(subSize - 2, 0) : subSize,
          });
        }
      }
    } else {
      split = null;
    }

    var firstHost, lastHost;
    if (prefix <= 30) {
      firstHost = ipToString(network + 1);
      lastHost = ipToString(broadcast - 1);
    } else if (prefix === 31) {
      firstHost = ipToString(network);
      lastHost = ipToString(broadcast);
    } else {
      firstHost = lastHost = ipToString(address);
    }
    var privateRanges = [
      [parseIpv4("10.0.0.0"), 8],
      [parseIpv4("172.16.0.0"), 12],
      [parseIpv4("192.168.0.0"), 16],
    ];
    var isPrivate = privateRanges.some(function (range) {
      var size = Math.pow(2, 32 - range[1]);
      return Math.floor(address / size) === Math.floor(range[0] / size);
    });
    var isLoopback = firstOctet === 127;
    return {
      ip: ipToString(address),
      prefix: prefix,
      binary_ip: binaryIp(address),
      netmask: ipToString(mask),
      binary_mask: binaryIp(mask),
      wildcard: ipToString(total - 1),
      network: ipToString(network),
      binary_network: binaryIp(network),
      broadcast: ipToString(broadcast),
      binary_broadcast: binaryIp(broadcast),
      first_host: firstHost,
      last_host: lastHost,
      total_addresses: total,
      usable_hosts: usable,
      ip_class: ipClass,
      is_private: isPrivate,
      is_loopback: isLoopback,
      split: split,
      subnets: subnets,
      summary: ipToString(address) + "/" + prefix + ": network " + ipToString(network) +
        ", broadcast " + ipToString(broadcast) + ", mask " + ipToString(mask) +
        ", " + usable + " usable hosts, class " + ipClass + ".",
    };
  }

  /* ---------------------------------------------------------------- journey */

  function journey(payload) {
    var message = pyStr(payload.message || "");
    if (!message) throw ValidationError("Type a short message to send.");
    if (message.length > 12) {
      throw ValidationError("Keep the message to 12 characters so every stage stays readable.");
    }
    for (var c = 0; c < message.length; c++) {
      if (message.charCodeAt(c) > 127) {
        throw ValidationError("Use plain English letters, digits or symbols for this demo.");
      }
    }
    var byteRows = [];
    var codewords = [];
    message.split("").forEach(function (char) {
      var dataBits = char.charCodeAt(0).toString(2).padStart(8, "0");
      var codeword = hammingEncode(dataBits, "even").codeword;
      byteRows.push({
        char: char, ascii: char.charCodeAt(0),
        data_bits: dataBits, codeword: codeword,
      });
      codewords.push(codeword);
    });
    var joined = codewords.join("");
    var framed = bitStuffing({ data: joined, flag: "01111110" }).frame;
    var levels = lineCoding({ data: framed.slice(0, 64) }).schemes[2].levels;

    var flip = payload.flip;
    var received = joined;
    if (hasFlip(flip)) {
      flip = asInt(flip, "Flip position", 1, joined.length);
      received = flipBit(joined, flip - 1);
    } else {
      flip = null;
    }

    var correctedParts = [];
    var syndromes = [];
    var width = codewords[0].length;
    for (var i = 0; i < received.length; i += width) {
      var chunk = received.slice(i, i + width);
      var syndrome = hammingSyndrome(chunk, "even").syndrome;
      syndromes.push(syndrome);
      if (syndrome) chunk = flipBit(chunk, syndrome - 1);
      correctedParts.push(chunk);
    }
    var corrected = correctedParts.join("");
    var decoded = "";
    for (var j = 0; j < corrected.length; j += width) {
      var part = corrected.slice(j, j + width);
      var dataBits = "";
      for (var pos = 1; pos <= width; pos++) {
        if (!isPowerOfTwo(pos)) dataBits += part[pos - 1];
      }
      decoded += String.fromCharCode(parseInt(dataBits, 2));
    }

    var stages = [
      { title: "1. Sender message",
        detail: '"' + message + '" — ' + message.length + " character(s).",
        value: message },
      { title: "2. Convert to bits (ASCII)",
        detail: "Each character becomes 8 bits.",
        value: byteRows.map(function (row) { return row.data_bits; }).join(" ") },
      { title: "3. Add Hamming parity",
        detail: "4 parity bits per byte, so one flipped bit per byte can be corrected.",
        value: codewords.join(" ") },
      { title: "4. Frame it (bit stuffing)",
        detail: "Flag 01111110 at both ends; a 0 is stuffed after five 1s.",
        value: framed },
      { title: "5. Send as Manchester signal",
        detail: "Every bit becomes a high-low or low-high transition on the wire.",
        value: levels.map(function (lv) { return lv > 0 ? "H" : "L"; }).join("") +
          (framed.length > 64 ? "…" : "") },
      { title: "6. Noisy channel",
        detail: flip ? "Bit " + flip + " of the protected data was flipped by noise."
          : "No noise this time. Pick a flip position to damage one bit.",
        value: received },
      { title: "7. Receiver checks Hamming parity",
        detail: "Syndrome " + syndromes.join(", ") +
          (syndromes.some(function (s) { return s !== 0; })
            ? " — the error position is found and corrected."
            : " — all zero, nothing to correct."),
        value: corrected },
      { title: "8. Decoded message",
        detail: "Parity bits removed, bytes converted back to characters.",
        value: decoded },
    ];
    return {
      message: message,
      bytes: byteRows,
      codewords: codewords,
      joined: joined,
      framed: framed,
      levels: levels,
      flip: flip,
      received: received,
      syndromes: syndromes,
      corrected: corrected,
      decoded: decoded,
      recovered: decoded === message,
      stages: stages,
      summary: 'Journey: "' + message + '" sent with Hamming + bit stuffing + Manchester; ' +
        (flip ? "bit " + flip + " flipped in the channel and corrected; " : "no noise; ") +
        'receiver decoded "' + decoded + '".',
    };
  }

  var MODULES = {
    char_stuffing: charStuffing,
    bit_stuffing: bitStuffing,
    parity: parity,
    crc: crc,
    hamming: hamming,
    line_coding: lineCoding,
    ipv4: ipv4,
    journey: journey,
  };

  function compute(payload) {
    if (payload === null || typeof payload !== "object" || Array.isArray(payload)) {
      throw ValidationError("Request body must be a JSON object.");
    }
    var moduleName = pyStr(payload.module || "");
    if (!MODULES[moduleName]) {
      throw ValidationError("Unknown module: " + moduleName);
    }
    var result = MODULES[moduleName](payload);
    result.module = moduleName;
    return result;
  }

  var api = {
    ValidationError: ValidationError,
    compute: compute,
    charStuffing: charStuffing,
    bitStuffing: bitStuffing,
    parity: parity,
    crc: crc,
    hamming: hamming,
    lineCoding: lineCoding,
    ipv4: ipv4,
    journey: journey,
  };
  global.DataCommEngine = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
