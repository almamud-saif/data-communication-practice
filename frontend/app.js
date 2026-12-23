"use strict";

const $ = (id) => document.getElementById(id);
const state = {
  tab: "framing",
  results: {},
  bangla: false,
  autoTimer: null,
  wave: { progress: 0, playing: false, raf: null },
  journey: { step: -1, timer: null, playing: false },
};

const EXPLANATIONS = {
  framing: "Framing tells the receiver where one frame ends and the next begins. The flag pattern must never appear inside the data, so whenever the data starts to look like a flag, an extra bit or character is stuffed in. The receiver removes the stuffed pieces and gets the exact original data back.",
  error: "Noise can flip bits on the wire. A parity bit only notices that something went wrong. CRC divides the data by a generator polynomial and appends the remainder, which catches almost every error pattern. Hamming code goes further: its parity bits each watch a different group of positions, so the pattern of failed checks (the syndrome) points exactly at the broken bit and it can be corrected.",
  line: "Line coding turns bits into a physical signal. NRZ is simple but a long run of the same bit gives the receiver no timing clues. Manchester guarantees a transition in the middle of every bit, so the receiver can always recover the clock, at the cost of twice the bandwidth. AMI uses no signal for 0 and alternating pulses for 1.",
  ipv4: "An IPv4 address is split by the prefix length: the first bits name the network, the remaining bits name hosts inside it. The subnet mask marks the split, the network address has all host bits 0, and the broadcast address has them all 1. Splitting borrows host bits to create more, smaller networks.",
  journey: "This is the whole story in one trip: the message becomes bits, Hamming parity protects each byte, bit stuffing frames it, Manchester turns it into a signal, noise flips a bit, and the receiver uses the parity checks to find and fix the damage before decoding the message.",
};

const BANGLA_EXPLANATIONS = {
  framing: "Framing দিয়ে receiver বোঝে একটা frame কোথায় শেষ আর পরেরটা কোথায় শুরু। Flag-এর pattern যেন data-র ভিতরে কখনো না আসে, তাই data flag-এর মতো দেখালেই মাঝখানে বাড়তি bit বা character ঢুকিয়ে দেওয়া হয়। Receiver সেই বাড়তি অংশ ফেলে দিয়ে আসল data ফিরে পায়।",
  error: "তার দিয়ে যাওয়ার পথে noise bit উল্টে দিতে পারে। Parity bit শুধু বুঝতে পারে কিছু একটা ভুল হয়েছে। CRC data-কে generator দিয়ে ভাগ করে ভাগশেষ যোগ করে দেয়, ফলে প্রায় সব error ধরা পড়ে। Hamming code আরও এগিয়ে: প্রতিটা parity bit আলাদা আলাদা position পাহারা দেয়, তাই কোন check গুলো fail করলো সেটা দেখলেই বোঝা যায় ঠিক কোন bit টা নষ্ট হয়েছে, আর সেটা ঠিকও করা যায়।",
  line: "Line coding bit-কে আসল signal-এ বদলে দেয়। NRZ সহজ, কিন্তু একই bit অনেকক্ষণ চললে receiver সময়ের হিসাব হারিয়ে ফেলে। Manchester-এ প্রতিটা bit-এর মাঝখানে অবশ্যই একটা transition থাকে, তাই receiver সবসময় clock ফিরে পায়, যদিও bandwidth দ্বিগুণ লাগে। AMI-তে 0 মানে কোনো signal নেই, আর 1 গুলো একবার positive একবার negative pulse হয়।",
  ipv4: "IPv4 address-কে prefix length দিয়ে ভাগ করা হয়: প্রথম অংশটা network-এর নাম, বাকি অংশটা সেই network-এর ভিতরের host-এর নাম। Subnet mask এই ভাগটা চিহ্নিত করে, network address-এ host bit সব 0, broadcast address-এ সব 1। Subnet ভাগ করা মানে host bit ধার নিয়ে আরও বেশি ছোট ছোট network বানানো।",
  journey: "এটা পুরো গল্পটা এক যাত্রায়: message প্রথমে bit হয়, Hamming parity প্রতিটা byte-কে পাহারা দেয়, bit stuffing দিয়ে frame বানানো হয়, Manchester দিয়ে signal হয়ে তারে যায়, মাঝপথে noise একটা bit উল্টে দেয়, আর receiver parity check করে ভুলটা খুঁজে ঠিক করে message টা ফিরে পায়।",
};

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}
function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => { el.hidden = true; }, 2800);
}
function showError(message) {
  const box = $("errorBox");
  box.textContent = message || "";
  box.hidden = !message;
}

/* ---------------- backend ---------------- */

async function compute(payload) {
  const response = await fetch("/api/compute", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Backend request failed.");
  return data;
}

function payloadFor(tab) {
  if (tab === "framing") {
    return {
      module: $("framingMode").value,
      data: $("framingData").value,
      flag: $("framingFlag").value,
      start: $("framingStart").value,
      end: $("framingEnd").value,
    };
  }
  if (tab === "error") {
    return {
      module: $("errorMode").value,
      data: $("errorData").value,
      generator: $("crcGenerator").value,
      parity: $("hammingParity").value,
      flip: Number($("errorFlip").value || 0),
    };
  }
  if (tab === "line") return { module: "line_coding", data: $("lineData").value };
  if (tab === "ipv4") {
    return {
      module: "ipv4",
      ip: $("ipAddress").value,
      prefix: Number($("ipPrefix").value),
      split: Number($("ipSplit").value || 0),
    };
  }
  return {
    module: "journey",
    message: $("journeyMessage").value,
    flip: Number($("journeyFlip").value || 0),
  };
}

const runSeq = {};
async function run(tab = state.tab) {
  const seq = (runSeq[tab] = (runSeq[tab] || 0) + 1);
  try {
    const result = await compute(payloadFor(tab));
    if (seq !== runSeq[tab]) return; // a newer request already won
    state.results[tab] = result;
    showError("");
    render(tab, result);
    updateExplanation();
    saveScenario();
  } catch (err) {
    showError(err.message);
  }
}

function scheduleRun() {
  clearTimeout(state.autoTimer);
  state.autoTimer = setTimeout(() => run(), 350);
}

function updateExplanation() {
  $("explanation").textContent = state.bangla
    ? BANGLA_EXPLANATIONS[state.tab]
    : EXPLANATIONS[state.tab];
  $("banglaBtn").textContent = state.bangla ? "Explain in English" : "বাংলায় বুঝাও";
}

/* ---------------- shared render helpers ---------------- */

function cellsHtml(cells) {
  return `<div class="cells">${cells.map((c) =>
    `<span class="cell ${c.kind}" title="${escapeHtml(c.note || "")}">${escapeHtml(c.char)}</span>`).join("")}</div>`;
}
function stepsHtml(steps) {
  return `<h3>Step by step</h3><ol class="steps-list">${steps.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ol>`;
}
function legendHtml(items) {
  return `<div class="legend">${items.map(([cls, label]) =>
    `<span><span class="swatch" style="background:${cls}"></span>${label}</span>`).join("")}</div>`;
}

/* ---------------- framing ---------------- */

function renderFraming(r) {
  $("framingOutput").innerHTML = `
    <h3>Frame on the wire</h3>
    ${cellsHtml(r.cells)}
    ${legendHtml([["#4f46e5", "Flag"], ["#f59e0b", "Stuffed"], ["#e8ecf6", "Data"]])}
    <div class="big-result">
      Frame: <span class="mono">${escapeHtml(r.frame)}</span><br>
      After de-stuffing: <span class="mono">${escapeHtml(r.destuffed)}</span>
      ${r.round_trip_ok ? '<span class="badge-ok">Original data recovered</span>' : '<span class="badge-bad">Mismatch</span>'}
    </div>
    ${stepsHtml(r.steps)}`;
}

/* ---------------- error control ---------------- */

function bitCells(bits, options = {}) {
  return `<div class="cells">${[...bits].map((bit, i) => {
    const pos = i + 1;
    let cls = "data";
    if (options.parityPositions && options.parityPositions.includes(pos)) cls = "parity-bit";
    if (options.remainderFrom && pos > options.remainderFrom) cls = "remainder";
    if (options.flip === pos) cls = "flipped";
    if (options.correctedAt === pos) cls = "corrected";
    const tag = options.clickable ? "button" : "span";
    const attrs = options.clickable ? ` type="button" data-flip="${pos}" title="Click to flip bit ${pos}"` : "";
    return `<${tag} class="cell ${cls}"${attrs}>${bit}</${tag}>`;
  }).join("")}</div>`;
}

function renderError(r) {
  const out = $("errorOutput");
  if (r.module === "parity") {
    out.innerHTML = `
      <div class="big-result">
        Data <span class="mono">${r.data}</span> has <strong>${r.ones}</strong> ones.<br>
        Even parity codeword: <span class="mono">${r.even.codeword}</span> (appended ${r.even.parity_bit})<br>
        Odd parity codeword: <span class="mono">${r.odd.codeword}</span> (appended ${r.odd.parity_bit})
      </div>
      ${stepsHtml(r.steps)}`;
    return;
  }
  if (r.module === "crc") {
    out.innerHTML = `
      <h3>Codeword (click a bit to damage it)</h3>
      ${bitCells(r.received, { clickable: true, flip: r.flip, remainderFrom: r.data.length })}
      ${legendHtml([["#e8ecf6", "Data"], ["#ec4899", "CRC remainder"], ["#dc2626", "Flipped by noise"]])}
      <div class="big-result">
        Generator <span class="mono">${r.generator}</span> &middot; remainder <span class="mono">${r.remainder}</span><br>
        Codeword: <span class="mono">${r.codeword}</span><br>
        ${r.flip
          ? `Received <span class="mono">${r.received}</span> &middot; syndrome <span class="mono">${r.syndrome}</span>
             ${r.error_detected ? '<span class="badge-bad">Error detected</span>' : '<span class="badge-ok">No error</span>'}
             <br><span class="hint">CRC knows something is wrong, but not which bit. That is Hamming's job.</span>`
          : `<span class="hint">Dividing the codeword by the generator gives remainder zero, so the receiver accepts it. Click a bit to damage it.</span>`}
      </div>
      <h3>Division steps (XOR)</h3>
      <ol class="steps-list">${r.steps.map((s) =>
        `<li>At position ${s.position + 1}: <span class="mono">${s.before}</span> XOR generator &rarr; <span class="mono">${s.after}</span></li>`).join("")}</ol>`;
    return;
  }
  // Hamming
  const parityPositions = r.positions.filter((p) => p.kind === "parity").map((p) => p.position);
  out.innerHTML = `
    <h3>Codeword (click a bit to damage it)</h3>
    ${bitCells(r.received, { clickable: true, flip: r.flip, parityPositions })}
    ${legendHtml([["#0f766e", "Parity bit"], ["#e8ecf6", "Data bit"], ["#dc2626", "Flipped by noise"]])}
    <div class="big-result">
      ${r.data} &rarr; <span class="mono">${r.codeword}</span> with <strong>${r.parity_bits}</strong> parity bits (${r.parity} parity).<br>
      ${r.flip
        ? `Syndrome = <strong>${r.syndrome}</strong>, so bit ${r.syndrome} is wrong and gets flipped back:
           <span class="mono">${r.corrected}</span> <span class="badge-ok">Corrected</span><br>
           Recovered data: <span class="mono">${r.extracted}</span>`
        : `<span class="hint">All parity checks pass. Click any bit above to simulate noise and watch the syndrome point at it.</span>`}
    </div>
    <h3>Who watches whom</h3>
    <div class="table-wrap"><table class="result-table">
      <thead><tr><th>Parity bit</th><th>Value</th><th>Covers positions</th><th>Ones covered</th></tr></thead>
      <tbody>${r.positions.filter((p) => p.kind === "parity").map((p) => `
        <tr><td>P${p.position}</td><td>${p.value}</td><td>${p.covers.join(", ")}</td><td>${p.ones_covered}</td></tr>`).join("")}
      </tbody></table></div>
    <h3>Receiver checks</h3>
    <ol class="steps-list">${r.checks.map((c) =>
      `<li>Check P${c.parity_position} over positions ${c.covers.join(", ")}: ${c.ones} ones &rarr;
       ${c.ok ? "<strong>pass</strong>" : "<strong>fail</strong>, add " + c.parity_position + " to the syndrome"}</li>`).join("")}
    </ol>`;
}

/* ---------------- line coding ---------------- */

function waveformSvg(bits, levels, options = {}) {
  const width = 900;
  const height = options.small ? 92 : 190;
  const padX = 26;
  const top = options.small ? 26 : 44;
  const mid = top + (height - top - 16) / 2;
  const amp = (height - top - 16) / 2 - 4;
  const stepX = (width - padX * 2) / bits.length;
  const halfX = stepX / 2;
  const y = (level) => mid - level * amp;

  let path = "";
  levels.forEach((level, i) => {
    const x1 = padX + i * halfX;
    const x2 = x1 + halfX;
    if (i === 0) path += `M ${x1} ${y(level)} `;
    else path += `L ${x1} ${y(level)} `;
    path += `L ${x2} ${y(level)} `;
  });

  const separators = [...bits].map((bit, i) => {
    const x = padX + i * stepX;
    return `<line x1="${x}" y1="${top - 8}" x2="${x}" y2="${height - 12}" stroke="var(--border)" stroke-dasharray="3 4"/>
      <text x="${x + stepX / 2}" y="${top - 16}" text-anchor="middle" font-size="${options.small ? 13 : 17}" font-weight="800" fill="var(--text)">${bit}</text>`;
  }).join("");

  return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Waveform for ${bits}">
    ${options.highlight ? `<rect id="waveHighlight" x="${padX}" y="${top - 8}" width="${stepX}" height="${height - top - 4}" fill="rgba(79,70,229,0.13)" rx="6"/>` : ""}
    <line x1="${padX}" y1="${mid}" x2="${width - padX}" y2="${mid}" stroke="var(--border)"/>
    ${separators}
    <path d="${path}" fill="none" stroke="${options.color || "#4f46e5"}" stroke-width="${options.small ? 3 : 4}" stroke-linejoin="round" stroke-linecap="round"/>
    ${options.playhead ? `<line id="wavePlayhead" x1="${padX}" y1="${top - 10}" x2="${padX}" y2="${height - 10}" stroke="#dc2626" stroke-width="3" stroke-linecap="round"/>` : ""}
  </svg>`;
}

function renderLine(r) {
  const scheme = r.schemes.find((s) => s.id === $("lineScheme").value) || r.schemes[2];
  $("waveMain").innerHTML = `
    <div class="wave-box">
      <div class="wave-name">${scheme.name}</div>
      <div class="wave-rule">${scheme.rule}</div>
      ${waveformSvg(r.bits, scheme.levels, { playhead: true, highlight: true })}
    </div>`;
  $("waveCompare").innerHTML = r.schemes.map((s) => `
    <div class="wave-box">
      <div class="wave-name">${s.name}</div>
      <div class="wave-rule">${s.rule}</div>
      ${waveformSvg(r.bits, s.levels, { small: true, color: "#0f766e" })}
    </div>`).join("");
  $("waveSlider").max = r.bits.length;
  updateWavePosition();
}

function updateWavePosition() {
  const r = state.results.line;
  if (!r) return;
  const bits = r.bits.length;
  state.wave.progress = Math.min(state.wave.progress, bits);
  $("waveSlider").value = state.wave.progress;
  const padX = 26, width = 900;
  const stepX = (width - padX * 2) / bits;
  const x = padX + state.wave.progress * stepX;
  const playhead = $("wavePlayhead");
  if (playhead) { playhead.setAttribute("x1", x); playhead.setAttribute("x2", x); }
  const index = Math.min(bits - 1, Math.floor(state.wave.progress));
  const highlight = $("waveHighlight");
  if (highlight) highlight.setAttribute("x", padX + index * stepX);
  $("waveNow").textContent = state.wave.progress >= bits
    ? `Done. All ${bits} bits travelled on the wire. Press Play to watch again.`
    : `Now sending bit ${index + 1} of ${bits}: value ${r.bits[index]}.`;
}

function stopWave() {
  state.wave.playing = false;
  cancelAnimationFrame(state.wave.raf);
  $("wavePlayBtn").innerHTML = "&#9654; Play signal";
}
function playWave() {
  const r = state.results.line;
  if (!r) return;
  if (state.wave.progress >= r.bits.length) state.wave.progress = 0;
  state.wave.playing = true;
  $("wavePlayBtn").innerHTML = "&#10073;&#10073; Pause";
  let last = performance.now();
  const tick = (now) => {
    if (!state.wave.playing) return;
    state.wave.progress += ((now - last) / 1000) * Number($("waveSpeed").value);
    last = now;
    if (state.wave.progress >= r.bits.length) {
      state.wave.progress = r.bits.length;
      updateWavePosition();
      stopWave();
      return;
    }
    updateWavePosition();
    state.wave.raf = requestAnimationFrame(tick);
  };
  state.wave.raf = requestAnimationFrame(tick);
}

function downloadWavePng() {
  const r = state.results.line;
  if (!r) return toast("Open the line coding lab first.");
  const scheme = r.schemes.find((s) => s.id === $("lineScheme").value) || r.schemes[2];
  const canvas = document.createElement("canvas");
  canvas.width = 1500;
  canvas.height = 520;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#17203a";
  ctx.font = "bold 38px Segoe UI, Arial, sans-serif";
  ctx.fillText(`${scheme.name} — bits ${r.bits}`, 50, 70);
  ctx.font = "25px Segoe UI, Arial, sans-serif";
  ctx.fillStyle = "#5b6785";
  ctx.fillText(scheme.rule, 50, 112);
  const left = 60, width = canvas.width - 120, mid = 310, amp = 120;
  const stepX = width / r.bits.length;
  ctx.strokeStyle = "#d9e0f0";
  ctx.beginPath(); ctx.moveTo(left, mid); ctx.lineTo(left + width, mid); ctx.stroke();
  ctx.font = "bold 30px Segoe UI, Arial, sans-serif";
  ctx.fillStyle = "#17203a";
  [...r.bits].forEach((bit, i) => ctx.fillText(bit, left + i * stepX + stepX / 2 - 9, 175));
  ctx.strokeStyle = "#4f46e5";
  ctx.lineWidth = 6;
  ctx.lineJoin = "round";
  ctx.beginPath();
  scheme.levels.forEach((level, i) => {
    const x1 = left + i * (stepX / 2);
    const x2 = x1 + stepX / 2;
    const y = mid - level * amp;
    if (i === 0) ctx.moveTo(x1, y); else ctx.lineTo(x1, y);
    ctx.lineTo(x2, y);
  });
  ctx.stroke();
  canvas.toBlob((blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `waveform-${scheme.id}.png`;
    a.click();
    URL.revokeObjectURL(url);
  });
}

/* ---------------- IPv4 ---------------- */

function binaryRow(label, binary, prefix) {
  let bitIndex = 0;
  const parts = binary.split(".").map((octet) => {
    const bits = [...octet].map((bit) => {
      const cls = bitIndex < prefix ? "network" : "host";
      bitIndex += 1;
      return `<span class="bit ${cls}">${bit}</span>`;
    }).join("");
    return bits;
  }).join('<span class="dot">.</span>');
  return `<div class="binary-row"><span class="row-label">${label}</span><div class="binary-bits">${parts}</div></div>`;
}

function renderIpv4(r) {
  $("prefixLabel").textContent = `/${r.prefix}`;
  const stats = [
    [r.network, "Network address"],
    [r.broadcast, "Broadcast address"],
    [r.netmask, "Subnet mask"],
    [r.wildcard, "Wildcard mask"],
    [`${r.first_host} – ${r.last_host}`, "Usable host range"],
    [r.usable_hosts.toLocaleString(), "Usable hosts"],
    [r.total_addresses.toLocaleString(), "Total addresses"],
    [`Class ${r.ip_class}`, r.is_private ? "Private address" : "Public address"],
  ];
  $("ipOutput").innerHTML = `
    ${binaryRow(`IP ${r.ip}/${r.prefix} in binary`, r.binary_ip, r.prefix)}
    ${binaryRow("Subnet mask", r.binary_mask, r.prefix)}
    ${binaryRow("Network address", r.binary_network, r.prefix)}
    ${binaryRow("Broadcast address", r.binary_broadcast, r.prefix)}
    ${legendHtml([["#4f46e5", `Network bits (${r.prefix})`], ["#f59e0b", `Host bits (${32 - r.prefix})`]])}
    <div class="stat-cards">${stats.map(([value, label]) =>
      `<div class="stat-card"><div class="value" style="font-size:18px">${escapeHtml(value)}</div><div class="label">${label}</div></div>`).join("")}
    </div>
    ${r.subnets.length ? `
      <h3>Split into /${r.split} subnets (${r.subnets.length})</h3>
      <div class="table-wrap"><table class="result-table">
        <thead><tr><th>#</th><th>Network</th><th>CIDR</th><th>Broadcast</th><th>Usable hosts</th></tr></thead>
        <tbody>${r.subnets.map((s, i) => `
          <tr><td>${i + 1}</td><td>${s.network}</td><td>${s.cidr}</td><td>${s.broadcast}</td><td>${s.hosts}</td></tr>`).join("")}
        </tbody></table></div>` : ""}`;
}

/* ---------------- journey ---------------- */

function renderJourney(r) {
  $("journeyOutput").innerHTML = `
    <div class="big-result">
      Sender: <span class="mono">"${escapeHtml(r.message)}"</span> &rarr;
      Receiver: <span class="mono">"${escapeHtml(r.decoded)}"</span>
      ${r.recovered ? '<span class="badge-ok">Message recovered</span>' : '<span class="badge-bad">Message damaged</span>'}
    </div>
    ${r.stages.map((stage, i) => `
      ${i ? '<div class="stage-arrow">&#8595;</div>' : ""}
      <div class="stage-card" data-stage="${i}">
        <h3>${escapeHtml(stage.title)}</h3>
        <p>${escapeHtml(stage.detail)}</p>
        <div class="mono">${escapeHtml(stage.value)}</div>
      </div>`).join("")}`;
  markJourneyStep(state.journey.step);
}

function markJourneyStep(step) {
  document.querySelectorAll(".stage-card").forEach((card, i) => {
    card.classList.toggle("seen", step === -1 || i <= step);
    card.classList.toggle("active", i === step);
  });
}

function stopJourney() {
  state.journey.playing = false;
  clearInterval(state.journey.timer);
  $("journeyPlayBtn").innerHTML = "&#9654; Play journey";
}
function playJourney() {
  const r = state.results.journey;
  if (!r) return;
  stopJourney();
  state.journey.playing = true;
  state.journey.step = -1;
  $("journeyPlayBtn").innerHTML = "&#10073;&#10073; Pause";
  const advance = () => {
    state.journey.step += 1;
    markJourneyStep(state.journey.step);
    const card = document.querySelector(`[data-stage="${state.journey.step}"]`);
    if (card) card.scrollIntoView({ behavior: "smooth", block: "nearest" });
    if (state.journey.step >= r.stages.length - 1) stopJourney();
  };
  advance();
  state.journey.timer = setInterval(advance, Number($("journeySpeed").value));
}

/* ---------------- render dispatch ---------------- */

function render(tab, result) {
  if (tab === "framing") renderFraming(result);
  else if (tab === "error") renderError(result);
  else if (tab === "line") renderLine(result);
  else if (tab === "ipv4") renderIpv4(result);
  else if (tab === "journey") renderJourney(result);
}

function switchTab(tab) {
  state.tab = tab;
  document.querySelectorAll(".tab").forEach((el) =>
    el.classList.toggle("active", el.dataset.tab === tab));
  document.querySelectorAll(".lab-panel").forEach((el) =>
    { el.hidden = el.dataset.panel !== tab; });
  updateExplanation();
  renderLabGuide();
  renderQuiz();
  if (!state.results[tab]) run(tab);
  else saveScenario();
}

/* ---------------- scenario save / share ---------------- */

const INPUT_IDS = [
  "framingMode", "framingData", "framingFlag", "framingStart", "framingEnd",
  "errorMode", "errorData", "crcGenerator", "hammingParity", "errorFlip",
  "lineData", "lineScheme", "ipAddress", "ipPrefix", "ipSplit",
  "journeyMessage", "journeyFlip",
];

function collectScenario() {
  const inputs = {};
  INPUT_IDS.forEach((id) => { inputs[id] = $(id).value; });
  return { tab: state.tab, inputs };
}
function applyScenario(data) {
  if (!data || typeof data !== "object") return false;
  if (data.inputs) {
    INPUT_IDS.forEach((id) => {
      if (data.inputs[id] !== undefined) $(id).value = data.inputs[id];
    });
  }
  syncModeVisibility();
  if (data.tab) state.tab = data.tab;
  return true;
}
function saveScenario() {
  try { localStorage.setItem("datacomm-scenario", JSON.stringify(collectScenario())); }
  catch (e) { /* ignore */ }
}
async function copyShareLink() {
  const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(collectScenario()))));
  const url = `${location.origin}${location.pathname}#s=${encoded}`;
  try {
    await navigator.clipboard.writeText(url);
    toast("Share link copied. It reopens this exact lab and inputs.");
  } catch (e) { toast("Copy failed in this browser."); }
}
async function copySummary() {
  const result = state.results[state.tab];
  if (!result) return toast("Nothing to copy yet.");
  try {
    await navigator.clipboard.writeText(result.summary);
    toast("Summary copied.");
  } catch (e) { toast("Copy failed in this browser."); }
}

/* ---------------- events ---------------- */

function syncModeVisibility() {
  const framing = $("framingMode").value;
  $("framingBitOpts").hidden = framing !== "bit_stuffing";
  $("framingCharOpts").hidden = framing !== "char_stuffing";
  const error = $("errorMode").value;
  $("crcOpts").hidden = error !== "crc";
  $("hammingOpts").hidden = error !== "hamming";
  $("flipOpts").hidden = error === "parity";
}

$("tabs").addEventListener("click", (event) => {
  const tab = event.target.closest("[data-tab]");
  if (tab) switchTab(tab.dataset.tab);
});
document.querySelectorAll("[data-goto]").forEach((btn) =>
  btn.addEventListener("click", () => {
    switchTab(btn.dataset.goto);
    if (btn.dataset.goto === "journey") setTimeout(playJourney, 450);
    if (btn.dataset.goto === "line") setTimeout(playWave, 450);
    if (btn.dataset.goto === "error") {
      $("errorMode").value = "hamming";
      syncModeVisibility();
      if (Number($("errorFlip").value || 0) === 0) $("errorFlip").value = 5;
      run("error");
    }
  }));

INPUT_IDS.forEach((id) => {
  $(id).addEventListener("input", () => {
    if (id === "ipPrefix") $("prefixLabel").textContent = `/${$("ipPrefix").value}`;
    if (id === "journeyMessage" || id === "journeyFlip") state.journey.step = -1;
    scheduleRun();
  });
  $(id).addEventListener("change", () => {
    syncModeVisibility();
    if (id === "framingMode") {
      $("framingData").value = $("framingMode").value === "char_stuffing"
        ? "HELLO SE" : "011111101111110";
    }
    if (id === "errorMode") {
      $("errorData").value = $("errorMode").value === "crc" ? "1101011111" : "1011";
      $("errorFlip").value = 0;
    }
    scheduleRun();
  });
});
$("lineScheme").addEventListener("change", () => {
  if (state.results.line) renderLine(state.results.line);
});

$("errorOutput").addEventListener("click", (event) => {
  const bit = event.target.closest("[data-flip]");
  if (!bit) return;
  const pos = Number(bit.dataset.flip);
  $("errorFlip").value = Number($("errorFlip").value) === pos ? 0 : pos;
  run("error");
});
$("clearFlipBtn").addEventListener("click", () => {
  $("errorFlip").value = 0;
  run("error");
});

document.querySelectorAll("[data-preset]").forEach((btn) =>
  btn.addEventListener("click", () => {
    const preset = btn.dataset.preset;
    if (preset === "framing-ones") {
      $("framingMode").value = "bit_stuffing";
      $("framingData").value = "111111111111";
    } else if (preset === "framing-text") {
      $("framingMode").value = "char_stuffing";
      $("framingData").value = "HELLO SE";
    } else if (preset === "ip-home") {
      $("ipAddress").value = "192.168.1.25"; $("ipPrefix").value = 24; $("ipSplit").value = 0;
    } else if (preset === "ip-campus") {
      $("ipAddress").value = "172.16.35.200"; $("ipPrefix").value = 20; $("ipSplit").value = 0;
    } else if (preset === "ip-public") {
      $("ipAddress").value = "8.8.8.8"; $("ipPrefix").value = 24; $("ipSplit").value = 0;
    }
    syncModeVisibility();
    run();
  }));

$("wavePlayBtn").addEventListener("click", () => {
  state.wave.playing ? stopWave() : playWave();
});
$("waveSlider").addEventListener("input", (event) => {
  stopWave();
  state.wave.progress = Number(event.target.value);
  updateWavePosition();
});
$("wavePngBtn").addEventListener("click", downloadWavePng);
$("journeyPlayBtn").addEventListener("click", () => {
  state.journey.playing ? stopJourney() : playJourney();
});
$("banglaBtn").addEventListener("click", () => setLanguage(!state.bangla));
$("copyBtn").addEventListener("click", copySummary);
$("shareBtn").addEventListener("click", copyShareLink);
$("themeToggle").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  $("themeToggle").textContent = next === "dark" ? "Light mode" : "Dark mode";
  try { localStorage.setItem("datacomm-theme", next); } catch (e) { /* ignore */ }
});

/* ---------------- init ---------------- */

(function init() {
  try {
    const theme = localStorage.getItem("datacomm-theme");
    if (theme) {
      document.documentElement.dataset.theme = theme;
      $("themeToggle").textContent = theme === "dark" ? "Light mode" : "Dark mode";
    }
  } catch (e) { /* ignore */ }

  let restored = false;
  if (location.hash.startsWith("#s=")) {
    try {
      restored = applyScenario(
        JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(3))))));
    } catch (e) { restored = false; }
  }
  if (!restored) {
    try {
      const saved = JSON.parse(localStorage.getItem("datacomm-scenario") || "null");
      if (saved) applyScenario(saved);
    } catch (e) { /* ignore */ }
  }
  syncModeVisibility();
  syncSplitOptions();
  $("prefixLabel").textContent = `/${$("ipPrefix").value}`;
  try {
    if (localStorage.getItem("datacomm-lang") === "bn") state.bangla = true;
  } catch (e) { /* ignore */ }
  $("langBtn").textContent = state.bangla ? "English" : "বাংলা";

  fetch("/api/health")
    .then((r) => r.json())
    .then(() => {
      const pill = $("backendStatus");
      pill.classList.add("ok");
      pill.innerHTML = '<span class="dot"></span>Backend connected';
      switchTab(state.tab);
      const params = new URLSearchParams(location.search);
      if (params.get("guide") === "1") openGuide();
      if (params.get("tour") === "1") showTourStep(0);
    })
    .catch(() => {
      const pill = $("backendStatus");
      pill.classList.add("down");
      pill.innerHTML = '<span class="dot"></span>Backend not reachable';
      showError("Backend is not reachable. Start the app with START-DATACOMM.bat, then refresh.");
      updateExplanation();
    });
})();

/* ---------------- user guide, tour, quiz ---------------- */

const LAB_GUIDE = {
  framing: {
    en: {
      title: "Framing lab — how to use it",
      steps: [
        "<strong>Pick a method</strong> — bit stuffing for 0/1 data, character stuffing for text.",
        "<strong>Type your data.</strong> The frame updates by itself, no Run button needed.",
        "Look for the <strong>orange stuffed pieces</strong>: they stop the flag pattern appearing inside the data.",
        "Check the green badge: de-stuffing must return your <strong>exact original data</strong>.",
      ],
      tryLabel: "Try: data full of ones",
    },
    bn: {
      title: "Framing lab — কীভাবে ব্যবহার করবে",
      steps: [
        "<strong>Method বাছো</strong> — 0/1 data-র জন্য bit stuffing, লেখার জন্য character stuffing।",
        "<strong>Data লিখো।</strong> Frame নিজে নিজেই update হবে, Run button চাপতে হবে না।",
        "<strong>কমলা রঙের stuffed অংশগুলো</strong> দেখো: এগুলোই flag-এর pattern-কে data-র ভিতরে আসতে বাধা দেয়।",
        "সবুজ badge টা দেখো: de-stuffing-এর পর <strong>হুবহু আসল data</strong> ফিরে আসতে হবে।",
      ],
      tryLabel: "Try করো: অনেকগুলো 1",
    },
  },
  error: {
    en: {
      title: "Error control lab — how to use it",
      steps: [
        "<strong>Pick a method</strong> — start with Hamming code.",
        "<strong>Click any bit</strong> in the codeword to damage it, like noise on a real wire.",
        "Watch the <strong>syndrome</strong>: it tells the receiver exactly which bit broke.",
        "Try <strong>CRC</strong> next: it detects the damage but cannot point at the bit.",
      ],
      tryLabel: "Try: break bit 5, watch it heal",
    },
    bn: {
      title: "Error control lab — কীভাবে ব্যবহার করবে",
      steps: [
        "<strong>Method বাছো</strong> — প্রথমে Hamming code দিয়ে শুরু করো।",
        "Codeword-এর যেকোনো <strong>bit-এ click করে নষ্ট করো</strong>, ঠিক আসল তারে noise যেভাবে নষ্ট করে।",
        "<strong>Syndrome</strong> টা দেখো: এটা receiver-কে বলে দেয় ঠিক কোন bit টা ভেঙেছে।",
        "এরপর <strong>CRC</strong> try করো: এটা ক্ষতি ধরতে পারে, কিন্তু কোন bit সেটা বলতে পারে না।",
      ],
      tryLabel: "Try করো: 5 নম্বর bit ভেঙে সারতে দেখো",
    },
  },
  line: {
    en: {
      title: "Line coding lab — how to use it",
      steps: [
        "<strong>Type some bits</strong>, for example 10110010.",
        "Press <strong>Play signal</strong> and watch each bit travel; use <strong>Very slow</strong> for class demonstration.",
        "Compare all <strong>five waveforms</strong> below — same bits, five different signals.",
        "Notice Manchester: there is a <strong>transition in the middle of every bit</strong>.",
      ],
      tryLabel: "Try: play Manchester very slowly",
    },
    bn: {
      title: "Line coding lab — কীভাবে ব্যবহার করবে",
      steps: [
        "<strong>কিছু bit লিখো</strong>, যেমন 10110010।",
        "<strong>Play signal</strong> চাপো আর প্রতিটা bit-কে তার দিয়ে যেতে দেখো; class-এ দেখাতে <strong>Very slow</strong> ব্যবহার করো।",
        "নিচের <strong>পাঁচটা waveform</strong> compare করো — একই bit, পাঁচ রকম signal।",
        "Manchester টা লক্ষ্য করো: <strong>প্রতিটা bit-এর মাঝখানে একটা transition</strong> আছেই।",
      ],
      tryLabel: "Try করো: Manchester খুব ধীরে চালাও",
    },
  },
  ipv4: {
    en: {
      title: "IPv4 subnet lab — how to use it",
      steps: [
        "<strong>Type an IP address</strong>, for example your home router's 192.168.1.1.",
        "<strong>Drag the prefix slider.</strong> Blue bits are the network, orange bits are hosts.",
        "Read the <strong>network, broadcast and host range</strong> cards below.",
        "Try <strong>splitting</strong> the network into smaller subnets and read the table.",
      ],
      tryLabel: "Try: split a /24 into four /26",
    },
    bn: {
      title: "IPv4 subnet lab — কীভাবে ব্যবহার করবে",
      steps: [
        "<strong>একটা IP address লিখো</strong>, যেমন বাসার router-এর 192.168.1.1।",
        "<strong>Prefix slider টা টানো।</strong> নীল bit গুলো network, কমলা bit গুলো host।",
        "নিচের card গুলোতে <strong>network, broadcast আর host range</strong> পড়ো।",
        "Network-টাকে ছোট ছোট <strong>subnet-এ ভাগ</strong> করে table টা দেখো।",
      ],
      tryLabel: "Try করো: /24 কে চারটা /26 বানাও",
    },
  },
  journey: {
    en: {
      title: "Sender to receiver — how to use it",
      steps: [
        "<strong>Type a short message</strong>, like your name.",
        "Choose a <strong>bit for the noise to flip</strong>, or set 0 for a clean channel.",
        "Press <strong>Play journey</strong> and follow the message stage by stage.",
        "At the end, check: did the receiver <strong>recover your exact message</strong>?",
      ],
      tryLabel: "Try: send “Hello” with noise",
    },
    bn: {
      title: "Sender থেকে receiver — কীভাবে ব্যবহার করবে",
      steps: [
        "<strong>ছোট একটা message লিখো</strong>, যেমন তোমার নাম।",
        "Noise কোন <strong>bit টা উল্টে দেবে</strong> বাছো, অথবা পরিষ্কার channel-এর জন্য 0 দাও।",
        "<strong>Play journey</strong> চাপো আর ধাপে ধাপে message টাকে অনুসরণ করো।",
        "শেষে দেখো: receiver কি তোমার <strong>হুবহু message টাই ফিরে পেলো</strong>?",
      ],
      tryLabel: "Try করো: noise সহ “Hello” পাঠাও",
    },
  },
};

const QUIZ = {
  framing: {
    en: {
      q: "Bit stuffing uses flag 01111110. The data is 11111 (five ones). What goes on the wire between the flags?",
      options: ["11111", "111110", "0111110"],
      answer: 1,
      why: "After five 1s a 0 is stuffed, giving 111110, so six 1s (the flag pattern) can never appear in the data.",
    },
    bn: {
      q: "Bit stuffing-এ flag হলো 01111110। Data হলো 11111 (পাঁচটা 1)। দুই flag-এর মাঝখানে তারে কী যাবে?",
      options: ["11111", "111110", "0111110"],
      answer: 1,
      why: "পাঁচটা 1-এর পর একটা 0 stuffed হয়, ফলে হয় 111110। তাই ছয়টা 1 (flag-এর pattern) data-র ভিতরে কখনো আসতে পারে না।",
    },
  },
  error: {
    en: {
      q: "A Hamming receiver calculates syndrome 5. What does that mean?",
      options: [
        "Five bits are wrong",
        "Bit 5 is wrong and should be flipped back",
        "The whole message must be sent again",
      ],
      answer: 1,
      why: "The syndrome is the position of the single wrong bit. Flip bit 5 and the codeword is correct again.",
    },
    bn: {
      q: "Hamming receiver syndrome হিসাব করে পেলো 5। এর মানে কী?",
      options: [
        "পাঁচটা bit ভুল",
        "5 নম্বর bit টা ভুল, সেটা উল্টে দিলেই ঠিক হবে",
        "পুরো message আবার পাঠাতে হবে",
      ],
      answer: 1,
      why: "Syndrome-ই হলো ভুল bit-টার position। 5 নম্বর bit উল্টে দিলেই codeword আবার ঠিক হয়ে যায়।",
    },
  },
  line: {
    en: {
      q: "Why is Manchester coding good for the receiver's clock?",
      options: [
        "It uses less bandwidth than NRZ",
        "Every bit has a transition in the middle",
        "It never sends a signal for 0",
      ],
      answer: 1,
      why: "The guaranteed mid-bit transition lets the receiver recover timing from the signal itself. The price is double bandwidth.",
    },
    bn: {
      q: "Receiver-এর clock-এর জন্য Manchester coding কেন ভালো?",
      options: [
        "এটা NRZ-এর চেয়ে কম bandwidth ব্যবহার করে",
        "প্রতিটা bit-এর মাঝখানে একটা transition থাকেই",
        "0-এর জন্য এটা কখনো signal পাঠায় না",
      ],
      answer: 1,
      why: "মাঝখানের নিশ্চিত transition দেখে receiver signal থেকেই সময়ের হিসাব ফিরে পায়। বিনিময়ে bandwidth লাগে দ্বিগুণ।",
    },
  },
  ipv4: {
    en: {
      q: "How many usable host addresses does a /26 network have?",
      options: ["64", "62", "30"],
      answer: 1,
      why: "A /26 leaves 6 host bits: 2^6 = 64 addresses, minus network and broadcast, leaves 62 usable hosts.",
    },
    bn: {
      q: "/26 network-এ কয়টা usable host address থাকে?",
      options: ["64", "62", "30"],
      answer: 1,
      why: "/26-এ host bit থাকে 6টা: 2^6 = 64টা address, network আর broadcast বাদ দিলে usable host থাকে 62টা।",
    },
  },
  journey: {
    en: {
      q: "In the journey, noise flips one bit. Which part of the system fixes it?",
      options: [
        "Bit stuffing",
        "Manchester encoding",
        "Hamming parity checks",
      ],
      answer: 2,
      why: "Framing only marks boundaries and Manchester only shapes the signal. The Hamming parity checks locate and correct the flipped bit.",
    },
    bn: {
      q: "Journey-তে noise একটা bit উল্টে দিলো। System-এর কোন অংশটা সেটা ঠিক করে?",
      options: [
        "Bit stuffing",
        "Manchester encoding",
        "Hamming parity check",
      ],
      answer: 2,
      why: "Framing শুধু সীমানা চিহ্নিত করে আর Manchester শুধু signal-এর আকার দেয়। Hamming parity check-ই উল্টে যাওয়া bit টা খুঁজে ঠিক করে।",
    },
  },
};

function lang() { return state.bangla ? "bn" : "en"; }

function renderLabGuide() {
  const guide = LAB_GUIDE[state.tab][lang()];
  $("labGuide").innerHTML = `
    <h2>${escapeHtml(guide.title)}</h2>
    <ol>${guide.steps.map((step) => `<li>${step}</li>`).join("")}</ol>
    <div class="guide-actions">
      <button class="btn btn-primary btn-small" type="button" id="tryExampleBtn">${escapeHtml(guide.tryLabel)}</button>
      <button class="btn btn-small" type="button" id="openGuideBtn">${state.bangla ? "পুরো user guide পড়ো" : "Read the full user guide"}</button>
    </div>`;
  $("tryExampleBtn").addEventListener("click", () => loadExample(state.tab));
  $("openGuideBtn").addEventListener("click", openGuide);
}

function renderQuiz() {
  const quiz = QUIZ[state.tab][lang()];
  $("quizTitle").textContent = state.bangla ? "নিজেকে যাচাই করো" : "Check yourself";
  $("quizHint").textContent = state.bangla
    ? "এই lab-এর উপর একটা ছোট প্রশ্ন।"
    : "One small question for this lab.";
  $("quizQuestion").textContent = quiz.q;
  $("quizFeedback").hidden = true;
  $("quizOptions").innerHTML = quiz.options.map((option, i) =>
    `<button type="button" class="quiz-option" data-option="${i}">${escapeHtml(option)}</button>`).join("");
  $("quizOptions").querySelectorAll(".quiz-option").forEach((btn) => {
    btn.addEventListener("click", () => {
      const picked = Number(btn.dataset.option);
      $("quizOptions").querySelectorAll(".quiz-option").forEach((el, i) => {
        el.classList.toggle("correct", i === quiz.answer);
        el.classList.toggle("wrong", i === picked && picked !== quiz.answer);
      });
      const feedback = $("quizFeedback");
      feedback.hidden = false;
      feedback.innerHTML = `<strong>${picked === quiz.answer
        ? (state.bangla ? "ঠিক হয়েছে। " : "Correct. ")
        : (state.bangla ? "হয়নি, সবুজটাই ঠিক উত্তর। " : "Not quite — the green one is right. ")}</strong>${escapeHtml(quiz.why)}`;
    });
  });
}

function loadExample(tab) {
  if (tab === "framing") {
    $("framingMode").value = "bit_stuffing";
    $("framingData").value = "111111111111";
    $("framingFlag").value = "01111110";
  } else if (tab === "error") {
    $("errorMode").value = "hamming";
    $("errorData").value = "1011";
    $("hammingParity").value = "even";
    $("errorFlip").value = 5;
  } else if (tab === "line") {
    $("lineData").value = "10110010";
    $("lineScheme").value = "manchester";
    $("waveSpeed").value = "0.35";
    state.wave.progress = 0;
  } else if (tab === "ipv4") {
    $("ipAddress").value = "192.168.10.10";
    $("ipPrefix").value = 24;
    $("ipSplit").value = 26;
  } else if (tab === "journey") {
    $("journeyMessage").value = "Hello";
    $("journeyFlip").value = 10;
    state.journey.step = -1;
  }
  syncModeVisibility();
  syncSplitOptions();
  run(tab).then(() => {
    if (tab === "line") playWave();
    if (tab === "journey") playJourney();
  });
  toast(state.bangla ? "Example load হয়েছে। এখন নিজে বদলে বদলে দেখো।"
                     : "Example loaded. Now change things and watch what happens.");
}

/* ---- full guide modal ---- */

const GUIDE_SECTIONS = [
  {
    tab: "framing",
    en: {
      title: "1. Framing lab",
      body: `<p><strong>What it teaches:</strong> how a receiver knows where one frame ends and the next begins.</p>
        <ol><li>Choose <strong>bit stuffing</strong> for 0/1 data or <strong>character stuffing</strong> for text.</li>
        <li>Type your data — the frame updates automatically.</li>
        <li>Orange pieces are <strong>stuffed</strong>: they prevent the flag pattern appearing inside the data.</li>
        <li>The green badge proves de-stuffing returns your exact original data.</li></ol>`,
    },
    bn: {
      title: "১. Framing lab",
      body: `<p><strong>যা শেখায়:</strong> receiver কীভাবে বোঝে একটা frame কোথায় শেষ আর পরেরটা কোথায় শুরু।</p>
        <ol><li>0/1 data-র জন্য <strong>bit stuffing</strong>, লেখার জন্য <strong>character stuffing</strong> বাছো।</li>
        <li>Data লিখো — frame নিজে নিজেই update হবে।</li>
        <li>কমলা অংশগুলো <strong>stuffed</strong>: এগুলো flag-এর pattern-কে data-র ভিতরে আসতে বাধা দেয়।</li>
        <li>সবুজ badge প্রমাণ করে de-stuffing-এ হুবহু আসল data ফিরে আসে।</li></ol>`,
    },
  },
  {
    tab: "error",
    en: {
      title: "2. Error control lab",
      body: `<p><strong>What it teaches:</strong> how noise damage is detected, and sometimes corrected.</p>
        <ol><li>Start with <strong>Hamming code</strong> and data 1011.</li>
        <li><strong>Click any bit</strong> in the codeword to flip it, like real noise.</li>
        <li>Read the <strong>syndrome</strong> — it is the position of the broken bit.</li>
        <li>Switch to <strong>CRC</strong>: it detects damage through division remainder, but cannot locate the bit. <strong>Parity</strong> is the simplest check of all.</li></ol>`,
    },
    bn: {
      title: "২. Error control lab",
      body: `<p><strong>যা শেখায়:</strong> noise-এর ক্ষতি কীভাবে ধরা পড়ে, আর কখনো কখনো ঠিকও করা যায়।</p>
        <ol><li><strong>Hamming code</strong> আর data 1011 দিয়ে শুরু করো।</li>
        <li>Codeword-এর যেকোনো <strong>bit-এ click করে উল্টে দাও</strong>, ঠিক আসল noise-এর মতো।</li>
        <li><strong>Syndrome</strong> টা পড়ো — এটাই ভাঙা bit-টার position।</li>
        <li>এরপর <strong>CRC</strong> দেখো: ভাগশেষ দিয়ে ক্ষতি ধরে, কিন্তু কোন bit সেটা বলতে পারে না। <strong>Parity</strong> সবচেয়ে সহজ check।</li></ol>`,
    },
  },
  {
    tab: "line",
    en: {
      title: "3. Line coding lab",
      body: `<p><strong>What it teaches:</strong> how bits become a physical signal on a wire.</p>
        <ol><li>Type bits and press <strong>Play signal</strong>. Use <strong>Very slow</strong> when teaching.</li>
        <li>The red line is the travelling signal; the highlighted column is the current bit.</li>
        <li>Compare <strong>NRZ-L, NRZ-I, Manchester, Differential Manchester and AMI</strong> below.</li>
        <li>Download the waveform as a <strong>PNG</strong> for notes or slides.</li></ol>`,
    },
    bn: {
      title: "৩. Line coding lab",
      body: `<p><strong>যা শেখায়:</strong> bit কীভাবে তারের উপর আসল signal হয়ে যায়।</p>
        <ol><li>Bit লিখে <strong>Play signal</strong> চাপো। পড়ানোর সময় <strong>Very slow</strong> ব্যবহার করো।</li>
        <li>লাল লাইনটা হলো চলমান signal; রঙ করা column টা বর্তমান bit।</li>
        <li>নিচে <strong>NRZ-L, NRZ-I, Manchester, Differential Manchester আর AMI</strong> compare করো।</li>
        <li>Note বা slide-এর জন্য waveform টা <strong>PNG</strong> হিসেবে download করো।</li></ol>`,
    },
  },
  {
    tab: "ipv4",
    en: {
      title: "4. IPv4 subnet lab",
      body: `<p><strong>What it teaches:</strong> how an IP address is split into network and host parts.</p>
        <ol><li>Type an IP address and <strong>drag the prefix slider</strong>.</li>
        <li><strong>Blue bits</strong> name the network, <strong>orange bits</strong> name hosts.</li>
        <li>Read network, broadcast, mask and usable host range from the cards.</li>
        <li><strong>Split</strong> the network to see smaller subnets in a table.</li></ol>`,
    },
    bn: {
      title: "৪. IPv4 subnet lab",
      body: `<p><strong>যা শেখায়:</strong> IP address কীভাবে network আর host অংশে ভাগ হয়।</p>
        <ol><li>IP address লিখে <strong>prefix slider টা টানো</strong>।</li>
        <li><strong>নীল bit</strong> network-এর নাম, <strong>কমলা bit</strong> host-এর নাম।</li>
        <li>Card গুলোতে network, broadcast, mask আর usable host range পড়ো।</li>
        <li>Network-টাকে <strong>ভাগ</strong> করে ছোট subnet গুলো table-এ দেখো।</li></ol>`,
    },
  },
  {
    tab: "journey",
    en: {
      title: "5. Sender to receiver journey",
      body: `<p><strong>What it teaches:</strong> how all the pieces work together in one real trip.</p>
        <ol><li>Type a short message and choose a bit for <strong>noise</strong> to flip.</li>
        <li>Press <strong>Play journey</strong> and follow all eight stages.</li>
        <li>ASCII bits get Hamming parity, then bit-stuffed framing, then a Manchester signal.</li>
        <li>The receiver's parity checks find and fix the flipped bit, and your message comes back.</li></ol>`,
    },
    bn: {
      title: "৫. Sender থেকে receiver যাত্রা",
      body: `<p><strong>যা শেখায়:</strong> সব অংশ মিলে একটা আসল যাত্রায় কীভাবে কাজ করে।</p>
        <ol><li>ছোট message লিখে <strong>noise</strong> কোন bit উল্টাবে বাছো।</li>
        <li><strong>Play journey</strong> চাপো আর আটটা ধাপই অনুসরণ করো।</li>
        <li>ASCII bit-এ Hamming parity বসে, তারপর bit-stuffed framing, তারপর Manchester signal।</li>
        <li>Receiver-এর parity check উল্টে যাওয়া bit টা খুঁজে ঠিক করে, আর তোমার message ফিরে আসে।</li></ol>`,
    },
  },
];

function renderGuide() {
  $("guideTitle").textContent = state.bangla ? "User guide — কীভাবে ব্যবহার করবে" : "User guide — how to use this lab";
  $("guideLangBtn").textContent = state.bangla ? "English" : "বাংলা";
  $("guideCloseBtn").textContent = state.bangla ? "বন্ধ করো" : "Close";
  const intro = state.bangla
    ? `<p>প্রতিটা lab-এ শুধু <strong>লিখো আর দেখো</strong> — result নিজে নিজেই update হয়, Run button খুঁজতে হয় না। কোনো lab-এ আটকে গেলে উপরের <strong>নীল guide box</strong> টা পড়ো, অথবা <strong>Guided tour</strong> চালাও। নিচের প্রতিটা অংশের শেষে <strong>Try</strong> button আছে, চাপলেই সেই example টা load হয়ে যাবে।</p>`
    : `<p>In every lab you just <strong>type and watch</strong> — results update by themselves, there is no Run button to hunt for. If you get stuck, read the <strong>blue guide box</strong> above each lab, or start the <strong>Guided tour</strong>. Each section below has a <strong>Try</strong> button that loads that example for you.</p>`;
  $("guideBody").innerHTML = intro + GUIDE_SECTIONS.map((section) => `
    <div class="guide-section">
      <h3>${escapeHtml(section[lang()].title)}</h3>
      ${section[lang()].body}
      <button class="btn btn-primary btn-small" type="button" data-try="${section.tab}">
        ${state.bangla ? "এই example টা try করো" : "Try this example"}
      </button>
    </div>`).join("");
  $("guideBody").querySelectorAll("[data-try]").forEach((btn) =>
    btn.addEventListener("click", () => {
      closeGuide();
      switchTab(btn.dataset.try);
      loadExample(btn.dataset.try);
    }));
}
function openGuide() {
  renderGuide();
  $("guideOverlay").hidden = false;
}
function closeGuide() { $("guideOverlay").hidden = true; }

/* ---- guided tour ---- */

const TOUR = [
  { tab: "framing",
    en: ["Welcome to the Data Communication Lab",
         "We will visit five small labs. First, framing: orange stuffed bits protect the flag. Try typing more 1s in the data box."],
    bn: ["Data Communication Lab-এ স্বাগতম",
         "আমরা পাঁচটা ছোট lab ঘুরবো। প্রথমে framing: কমলা stuffed bit গুলো flag-কে পাহারা দেয়। Data box-এ আরও 1 লিখে দেখো।"] },
  { tab: "error",
    en: ["Now break something",
         "This is Hamming code with bit 5 already damaged. The syndrome says 5, so the receiver flips bit 5 back. Click another bit to damage that one instead."],
    bn: ["এবার কিছু ভাঙো",
         "এটা Hamming code, 5 নম্বর bit আগেই নষ্ট করা। Syndrome বলছে 5, তাই receiver 5 নম্বর bit টাই উল্টে ঠিক করে। অন্য bit-এ click করে সেটা নষ্ট করে দেখো।"] },
  { tab: "line",
    en: ["Bits become a signal",
         "Manchester encoding is playing very slowly. Every bit has a transition in the middle, so the receiver can recover the clock. Compare the five waveforms below."],
    bn: ["Bit হয়ে যায় signal",
         "Manchester encoding খুব ধীরে চলছে। প্রতিটা bit-এর মাঝখানে transition আছে, তাই receiver clock ফিরে পায়। নিচের পাঁচটা waveform compare করো।"] },
  { tab: "ipv4",
    en: ["Split a network",
         "This /24 network is split into four /26 subnets. Drag the prefix slider and watch blue network bits and orange host bits change."],
    bn: ["Network ভাগ করো",
         "এই /24 network টা চারটা /26 subnet-এ ভাগ করা। Prefix slider টানো আর নীল network bit ও কমলা host bit বদলাতে দেখো।"] },
  { tab: "journey",
    en: ["The whole journey",
         "Finally, everything together: “Hello” is protected, framed, sent as a signal, damaged by noise, and corrected by the receiver. Press Play journey to watch it again."],
    bn: ["পুরো যাত্রা",
         "শেষে সব একসঙ্গে: “Hello” পাহারা পায়, frame হয়, signal হয়ে যায়, noise-এ নষ্ট হয়, আর receiver ঠিক করে ফেলে। আবার দেখতে Play journey চাপো।"] },
];
state.tourStep = -1;

function showTourStep(step) {
  state.tourStep = Math.max(0, Math.min(TOUR.length - 1, step));
  const item = TOUR[state.tourStep];
  switchTab(item.tab);
  loadExample(item.tab);
  $("tourBanner").hidden = false;
  $("tourTitle").textContent = `${state.tourStep + 1}/${TOUR.length} · ${item[lang()][0]}`;
  $("tourText").textContent = item[lang()][1];
  $("tourBackBtn").disabled = state.tourStep === 0;
  $("tourNextBtn").textContent = state.tourStep === TOUR.length - 1
    ? (state.bangla ? "শেষ করো" : "Finish")
    : (state.bangla ? "পরেরটা" : "Next");
  $("tourBackBtn").textContent = state.bangla ? "আগেরটা" : "Back";
  $("tourEndBtn").textContent = state.bangla ? "Tour বন্ধ করো" : "End tour";
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function endTour() {
  $("tourBanner").hidden = true;
  state.tourStep = -1;
}

/* ---- language ---- */

function setLanguage(bangla) {
  state.bangla = bangla;
  $("langBtn").textContent = bangla ? "English" : "বাংলা";
  updateExplanation();
  renderLabGuide();
  renderQuiz();
  if (!$("guideOverlay").hidden) renderGuide();
  if (!$("tourBanner").hidden && state.tourStep >= 0) showTourStep(state.tourStep);
  try { localStorage.setItem("datacomm-lang", bangla ? "bn" : "en"); } catch (e) { /* ignore */ }
}

/* ---- split options follow the prefix ---- */

function syncSplitOptions() {
  const prefix = Number($("ipPrefix").value);
  const select = $("ipSplit");
  [...select.options].forEach((option) => {
    const value = Number(option.value);
    option.disabled = value !== 0 && value <= prefix;
  });
  if (Number(select.value) !== 0 && Number(select.value) <= prefix) select.value = "0";
}

/* ---- wire up ---- */

$("guideBtn").addEventListener("click", openGuide);
$("guideCloseBtn").addEventListener("click", closeGuide);
$("guideOverlay").addEventListener("click", (event) => {
  if (event.target === $("guideOverlay")) closeGuide();
});
document.addEventListener("keydown", (event) => {
  if (event.code === "Escape") { closeGuide(); endTour(); }
});
$("guideLangBtn").addEventListener("click", () => setLanguage(!state.bangla));
$("langBtn").addEventListener("click", () => setLanguage(!state.bangla));
$("tourBtn").addEventListener("click", () => showTourStep(0));
$("tourNextBtn").addEventListener("click", () => {
  if (state.tourStep >= TOUR.length - 1) endTour();
  else showTourStep(state.tourStep + 1);
});
$("tourBackBtn").addEventListener("click", () => showTourStep(state.tourStep - 1));
$("tourEndBtn").addEventListener("click", endTour);
$("ipPrefix").addEventListener("input", syncSplitOptions);
