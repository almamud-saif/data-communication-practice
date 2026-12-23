# User Guide / ব্যবহারকারীর গাইড

**English first, then Bangla.** The same guide is built into the app:
press **User guide** at the top, or **Guided tour** to be walked through
every lab step by step.

---

## English

### How to start

1. Open the live demo: https://almamud-saif.github.io/data-communication-practice/ — or double-click **`START-DATACOMM.bat`** (Windows) to run it on your own computer.
2. Nothing needs to be installed — it uses the Python already on the computer.
3. In every lab you just **type and watch**: results update automatically.
   There is no Run button to hunt for.
4. Press **বাংলা** at the top to switch all guides, hints, explanations and
   quiz questions to Bangla. Press **English** to switch back.
5. If you are new, press **Guided tour** and follow the banner at the bottom.

### 1. Framing lab

**What it teaches:** how a receiver knows where one frame ends and the next begins.

1. Choose **bit stuffing** for 0/1 data, or **character stuffing** for text.
2. Type your data. Orange pieces are **stuffed** — they stop the flag pattern
   appearing inside the data.
3. The green badge proves de-stuffing returns your exact original data.
4. Try this: data `111111111111` with flag `01111110`, and count the stuffed 0s.

### 2. Error control lab

**What it teaches:** how noise damage is detected, and sometimes corrected.

1. Start with **Hamming code**, data `1011`.
2. **Click any bit** in the codeword to flip it, like real noise on a wire.
3. Read the **syndrome** — it is the position of the broken bit, and the
   receiver flips it back.
4. Switch to **CRC** and flip a bit: the remainder (syndrome) is non-zero,
   so the error is detected, but CRC cannot say which bit broke.
5. **Parity** is the simplest check: one extra bit that makes the count of
   1s even or odd.

### 3. Line coding lab

**What it teaches:** how bits become a physical signal on a wire.

1. Type bits, press **Play signal**, and watch each bit travel.
   Use **Very slow** when teaching a class.
2. The red line is the travelling signal; the highlighted column is the
   current bit.
3. Compare **NRZ-L, NRZ-I, Manchester, Differential Manchester and AMI**
   below — same bits, five different signals.
4. Manchester always has a **transition in the middle of every bit**, so the
   receiver can recover the clock. Download the waveform as a **PNG** for
   notes or slides.

### 4. IPv4 subnet lab

**What it teaches:** how an IP address splits into network and host parts.

1. Type an IP address and **drag the prefix slider**.
2. **Blue bits** name the network, **orange bits** name hosts.
3. Read network, broadcast, subnet mask, host range and usable hosts.
4. **Split** the network (for example /24 into /26) and read the subnet table.

### 5. Sender → Receiver journey

**What it teaches:** how everything works together in one real trip.

1. Type a short message and choose a bit for **noise** to flip
   (0 means a clean channel).
2. Press **Play journey** and follow all eight stages.
3. ASCII bits get Hamming parity, then bit-stuffed framing, then a
   Manchester signal.
4. The receiver's parity checks find and fix the flipped bit, and your
   exact message comes back.

### Extra buttons

- **Check yourself** — one small quiz question under every lab, with the
  reason explained after you answer.
- **Copy summary** — copies a one-line result you can paste anywhere.
- **Copy share link** — anyone opening the link sees the same lab with the
  same inputs.
- **Dark mode** — easier on the eyes at night. Your inputs and language are
  remembered for next time.

---

## বাংলা

### কীভাবে শুরু করবে

1. **`START-DATACOMM.bat`**-এ double-click করো (Windows)। Browser নিজে থেকেই খুলবে।
2. কিছু install করতে হবে না — computer-এ থাকা Python দিয়েই চলে।
3. প্রতিটা lab-এ শুধু **লিখো আর দেখো**: result নিজে নিজেই update হয়।
   Run button খুঁজতে হয় না।
4. উপরের **বাংলা** button চাপলে সব guide, hint, ব্যাখ্যা আর quiz প্রশ্ন
   বাংলায় হয়ে যাবে। ফিরতে **English** চাপো।
5. নতুন হলে **Guided tour** চাপো আর নিচের banner অনুসরণ করো।

### ১. Framing lab

**যা শেখায়:** receiver কীভাবে বোঝে একটা frame কোথায় শেষ আর পরেরটা কোথায় শুরু।

1. 0/1 data-র জন্য **bit stuffing**, লেখার জন্য **character stuffing** বাছো।
2. Data লিখো। কমলা অংশগুলো **stuffed** — এগুলো flag-এর pattern-কে
   data-র ভিতরে আসতে বাধা দেয়।
3. সবুজ badge প্রমাণ করে de-stuffing-এ হুবহু আসল data ফিরে আসে।
4. Try করো: flag `01111110` দিয়ে data `111111111111`, stuffed 0 গুলো গুনো।

### ২. Error control lab

**যা শেখায়:** noise-এর ক্ষতি কীভাবে ধরা পড়ে, আর কখনো ঠিকও করা যায়।

1. **Hamming code** আর data `1011` দিয়ে শুরু করো।
2. Codeword-এর যেকোনো **bit-এ click করে উল্টে দাও**, ঠিক আসল তারে
   noise যেভাবে নষ্ট করে।
3. **Syndrome** টা পড়ো — এটাই ভাঙা bit-টার position, আর receiver
   সেটা উল্টে ঠিক করে দেয়।
4. **CRC**-তে গিয়ে bit উল্টাও: ভাগশেষ শূন্য হয় না, তাই error ধরা পড়ে,
   কিন্তু কোন bit ভেঙেছে CRC বলতে পারে না।
5. **Parity** সবচেয়ে সহজ check: একটা বাড়তি bit দিয়ে 1-এর সংখ্যা
   জোড় বা বিজোড় করা হয়।

### ৩. Line coding lab

**যা শেখায়:** bit কীভাবে তারের উপর আসল signal হয়ে যায়।

1. Bit লিখে **Play signal** চাপো আর প্রতিটা bit-কে যেতে দেখো।
   Class-এ পড়ানোর সময় **Very slow** ব্যবহার করো।
2. লাল লাইনটা চলমান signal; রঙ করা column টা বর্তমান bit।
3. নিচে **NRZ-L, NRZ-I, Manchester, Differential Manchester আর AMI**
   compare করো — একই bit, পাঁচ রকম signal।
4. Manchester-এ **প্রতিটা bit-এর মাঝখানে transition** থাকেই, তাই
   receiver clock ফিরে পায়। Note বা slide-এর জন্য waveform **PNG**
   download করা যায়।

### ৪. IPv4 subnet lab

**যা শেখায়:** IP address কীভাবে network আর host অংশে ভাগ হয়।

1. IP address লিখে **prefix slider টা টানো**।
2. **নীল bit** network-এর নাম, **কমলা bit** host-এর নাম।
3. Network, broadcast, subnet mask, host range আর usable host পড়ো।
4. Network-টাকে **ভাগ** করে (যেমন /24 থেকে /26) subnet table টা দেখো।

### ৫. Sender থেকে receiver যাত্রা

**যা শেখায়:** সব অংশ মিলে একটা আসল যাত্রায় কীভাবে কাজ করে।

1. ছোট message লিখে **noise** কোন bit উল্টাবে বাছো
   (0 মানে পরিষ্কার channel)।
2. **Play journey** চাপো আর আটটা ধাপই অনুসরণ করো।
3. ASCII bit-এ Hamming parity বসে, তারপর bit-stuffed framing,
   তারপর Manchester signal।
4. Receiver-এর parity check উল্টে যাওয়া bit টা খুঁজে ঠিক করে,
   আর তোমার হুবহু message ফিরে আসে।

### বাড়তি button গুলো

- **নিজেকে যাচাই করো** — প্রতিটা lab-এর নিচে একটা ছোট quiz প্রশ্ন,
  উত্তর দেওয়ার পর কারণটাও বুঝিয়ে দেয়।
- **Copy summary** — এক লাইনের result copy করে যেকোনো জায়গায় paste করা যায়।
- **Copy share link** — link টা খুললেই অন্যের browser-এ ঠিক একই lab
  একই input সহ আসবে।
- **Dark mode** — রাতে চোখের জন্য আরামদায়ক। তোমার input আর ভাষা
  পরেরবারের জন্য মনে রাখা হয়।

![App screenshot](screenshots/app.png)

Developed by **Md. Al Mamud**
