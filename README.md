# Data Communication Lab

**Live demo:** https://almamud-saif.github.io/data-communication-practice/  
The live version runs fully in your browser (the scheduling/lab engine is ported to JavaScript in `frontend/engine.js`), so there is nothing to install and no server to wait for. The Python backend stays in this repo for local use.


An interactive web lab for the core ideas of data communication. It started
in 2024 as a C console program (`legacy/Data-Communication-Original.c`) with a
numbered menu; it is now a small web app where every concept can be seen,
played with and broken on purpose.

![Data Communication Lab](screenshots/app.png)

## The five labs

1. **Framing** — character stuffing and bit stuffing, with flags and stuffed
   bits highlighted, step-by-step notes and an automatic de-stuffing check
   that proves the original data comes back.
2. **Error control** — parity bit, CRC (with every XOR division step) and
   Hamming code (even/odd). Click any bit in the codeword to damage it:
   CRC detects it, Hamming's syndrome points at it and corrects it.
3. **Line coding** — NRZ-L, NRZ-I, Manchester, Differential Manchester and
   AMI waveforms for the same bits, with an animated signal you can play at
   Very slow to Very fast speed, plus PNG export.
4. **IPv4 subnet** — drag the prefix slider and watch network/host bits
   change colour in binary; network, broadcast, mask, host range, class,
   private/public, and splitting into smaller subnets.
5. **Sender → Receiver journey** — a message travels through ASCII bits,
   Hamming parity, bit-stuffed framing and a Manchester signal; noise flips
   a bit in the channel and the receiver finds and fixes it.

Everything re-runs automatically as you type. A bilingual **user guide**
(English and Bangla) is built into the app and also lives in
[`USER-GUIDE.md`](USER-GUIDE.md); a **guided tour** walks through all five
labs with live examples, each lab has a "how to use it" box and a
**check-yourself quiz** question, explanations switch between English and
Bangla, results can be copied as a summary, and a share link reopens the
exact same lab with the exact same inputs.

## Run it

**Windows:** double-click `START-DATACOMM.bat`. The browser opens by itself.

**Any system with Python 3.10+:**

```bash
python backend/app.py
```

Then open the printed address (usually http://127.0.0.1:8766).

Nothing to install: the backend uses only the Python standard library and
the frontend is plain HTML, CSS and JavaScript with no build step and no
external requests, so it works fully offline.

## API

```http
POST /api/compute
{"module": "hamming", "data": "1011", "parity": "even", "flip": 5}
```

Modules: `char_stuffing`, `bit_stuffing`, `parity`, `crc`, `hamming`,
`line_coding`, `ipv4`, `journey`. Responses include step-by-step detail,
not just the final answer, so the frontend can visualise the process.

## Tests

```bash
python -m unittest discover backend -v
```

Textbook checks include bit stuffing of `011111101111110`, Hamming
`1011 -> 0110011` with single-bit correction, CRC remainder calculation,
Manchester levels, subnet maths and end-to-end message recovery after noise.

## Project structure

```
data-communication-lab/
├── START-DATACOMM.bat       one-click start on Windows
├── USER-GUIDE.md            bilingual user guide (English + Bangla)
├── backend/
│   ├── app.py               standard-library HTTP server + JSON API
│   ├── datacomm.py          framing / error control / line coding / IPv4
│   └── test_datacomm.py     unit tests
├── frontend/
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── legacy/
│   ├── Data-Communication-Original.c   the original 2024 console program
│   ├── Data-Communication-Updated.c    fixed, portable console version
│   └── README-Original.md              the original README, kept for history
└── screenshots/
```

## What was fixed from the original

- **CRC was promised in the old README but never implemented** — it is now a
  full lab with division steps. The old README also mentioned socket
  programming and told readers to compile a `crc.cpp` file that did not
  exist; both claims are gone.
- **Hamming error detection could never trigger**, because it checked the
  codeword it had just encoded. Now you can flip any bit and watch the
  syndrome find it.
- Unsafe `gets()` / `fflush(stdin)` input and recursive menus are replaced
  by validated input in the web app and in the updated C version.
- **NRZ-I and Manchester** are now drawn as real waveforms instead of
  printed letters, and NRZ-L, Differential Manchester and AMI were added.
- **IPv4** now validates the address and prefix, and handles /31 and /32
  host counts without overflow.
- Character stuffing no longer adds a stray leading space to the frame.

The updated console version can still be compiled on its own:

```bash
gcc legacy/Data-Communication-Updated.c -o datacomm -lm
./datacomm
```

## Author

**Md. Al Mamud**

- GitHub: https://github.com/almamud-saif
- Portfolio: https://mdalmamud.netlify.app

Copyright (c) 2026 Md. Al Mamud. Released under the [MIT License](LICENSE); please keep the copyright notice when reusing this work.
