# Module 12: Applied Cryptography, Token Analysis & Side-Channel Testing

You do not need to be a mathematician to uncover serious **Cryptographic Failures (OWASP A04:2025)** in real web applications. Most real-world bugs are **engineering misuse** of otherwise strong algorithms: predictable tokens, missing integrity tags (unauthenticated encryption), ECB mode leakage, nonce reuse, weak key derivation, or measurable timing side channels.

---

## 12.1 Recognizing Cryptographic Artifacts in Burp Traffic

Before sending tests, learn to eyeball the shape of encrypted, signed, and encoded blobs inside cookies, URLs, hidden form inputs, and JSON payloads:

| Artifact Pattern | Likely Format | First Question to Ask |
| :--- | :--- | :--- |
| Fixed hex length `32`, `40`, `64` chars | MD5 (128-bit), SHA-1 (160-bit), SHA-256 (256-bit) | Is this an unsalted password hash or weak HMAC? |
| Base64URL `header.payload.sig` | JWT (JWS) | Which `alg`? Verified? Proper `exp`/`aud`/`iss`? |
| Base64URL with **5** dot-separated parts | JWE (encrypted JWT) | Can algorithm/key confusion or replay occur? |
| Base64 decoding to exact multiple of `8` or `16` bytes | Block cipher (DES/3DES = 8B, AES = 16B) | Is ciphertext deterministic (ECB) or malleable (CBC without MAC)? |
| Prefixed `/wEP` or `/wED` in HTML form | ASP.NET `__VIEWSTATE` | Is ViewState MAC verification enabled? Encrypted? |
| Sequential/timestamp-shaped ID (`10482`, `uuidv1`) | Non-random identifier / UUIDv1 | Can another user's resource or reset link be predicted? |

### Using Decoder & Inspector for Byte-Length Profiling
In Burp Repeater, highlight any opaque cookie or token value and look at the **Inspector** panel:
- Base64-decode it and inspect the **Hex** tab.
- Measure total byte length: `len % 16 === 0` strongly hints at **AES-128/256** (block size 16 bytes), while `len % 8 === 0` hints at **Blowfish/DES/3DES**.
- Compare two tokens issued for the *same user* 5 seconds apart using **Comparer (Bytes mode)**:
  - Identical output for identical input → **Deterministic encryption (likely ECB or static IV)**!
  - First 16 bytes identical, remaining blocks differ → **Shared prefix / header or static IV in CBC/CTR**!
  - Completely different every time → Randomized IV/nonce (good baseline!).

---

## 12.2 Classic Engineering Misuse Patterns

### 1. ECB Mode Block Structure Leakage
In **Electronic Codebook (ECB)** mode, identical 16-byte plaintext blocks always produce identical 16-byte ciphertext blocks.
- **Architectural flaw:** Encrypting `{"role":"user","email":"aaaa..."}` without an IV or integrity tag exposes visible repeating blocks in **Comparer** and allows swapping or replaying blocks across tokens from the same key.
- **How to test safely:** Create two test accounts with slightly differing usernames of controlled length (e.g., 16 identical padding characters), capture both tokens, decode to hex, and check whether repeating 16-byte chunks align verbatim across the two ciphertexts.

### 2. Unauthenticated CBC Malleability & Padding Error Signals
**Cipher Block Chaining (CBC)** guarantees confidentiality *only* if paired with an **authenticated integrity tag** (HMAC-SHA256 in Encrypt-then-MAC, or switching to **AES-GCM / ChaCha20-Poly1305**).
- **Conceptual flaw:** Without a MAC, flipping a bit in ciphertext block `C[i-1]` flips the corresponding bit in decrypted plaintext block `P[i]` (turning `"isAdmin":0` toward `"isAdmin":1` while scrambling block `P[i-1]`).
- **Padding oracle indicator:** When a server decrypts modified ciphertext and returns *distinct* responses for **invalid padding** (e.g., `500 BadPaddingException` or 80ms error) versus **valid padding, invalid application payload** (e.g., `400 Invalid user JSON` or 20ms error), it exposes an information leak that weakens confidentiality completely.
- **Safe verification in Repeater:** Flip the *last byte* of a decoded token 4–5 times and compare status code, body message, byte length, and timing using **Comparer**. Report the observable differential + lack of AEAD/MAC rather than dumping data.

### 3. Weak Key Derivation & Static Secrets
- **Signs of weak password reset / magic-link tokens:**
  - Derived solely from `md5(email + timestamp)` or `sha256(userId + date)`.
  - Compare 3 tokens generated in quick succession for your own test account; check whether parts stay constant or increment monotonically.
- **Client-side encryption illusions:** JavaScript apps encrypting passwords or API payloads with a **hardcoded AES key in the `.js` bundle** give zero security against anyone reading the bundle (still rely on TLS + proper server-side controls).

---

## 12.3 Deep Entropy Analysis With Burp Sequencer

Never eyeball a token and declare "looks random." Run **Burp Sequencer** against *your own lab endpoint* (never against live email/SMS triggers):

### How to Interpret Sequencer Output
1. **Effective Entropy (bits):**
   - **< 64 bits:** Weak — insufficient margin against offline/distributed guessing.
   - **64–111 bits:** Acceptable only for short-lived, strictly rate-limited tokens (e.g., 10-minute reset link).
   - **≥ 128 bits:** Strong baseline (standard `crypto.randomBytes(16+)` / `secrets.token_urlsafe(32)`).
2. **Character-Level Analysis:** Checks whether every character position varies uniformly across its alphabet (catches hardcoded version prefixes or timestamp bytes occupying positions 0–8!).
3. **Bit-Level Analysis (FIPS-style tests):**
   - **FIPS Monobit / Poker / Runs tests:** Flags biased `0`/`1` counts or repeating short sequences.
   - **Spectral test:** Spots subtle periodic cycles generated by linear congruential PRNGs (LCGs) or flawed custom math.
   - **Correlation test:** Detects whether byte `N` of Token #2 depends statistically on Token #1.
4. **Gotcha:** Always collect **at least 500–2,000 samples** (minimum 100 for a quick sanity check); tiny samples trigger false red bars simply from statistical variance.

---

## 12.4 Timing Side-Channel Testing Methodology

Timing differences happen when code compares secrets byte-by-byte (returning early on first mismatch instead of constant-time `hmac.compareDigest`) or checks whether a username exists before running an expensive password hash (`bcrypt`/`argon2`).

### Why Naive Single-Request Timing Fails
Internet latency jitter often swings `±15 ms` to `±80 ms`. An amateur sends 1 request with a fake username (`120 ms`) and 1 with a valid username (`210 ms`) and jumps to conclusions.

### Disciplined Timing Verification in Burp
1. **Measure baseline variance first:** Send the exact same valid request **10 times** in Repeater (or use **Organizer**, which records per-item **response timing data** automatically!). Compute the spread (median and range).
2. **Interleave A/B requests** (`A, B, A, B, A, B...`) rather than running 10 `A`s then 10 `B`s — this cancels out transient server load spikes or CDN warm-up.
3. **Look for consistent user-enumeration gaps:** On password login forms, an unknown email that returns in **~12 ms** while a known email runs `bcrypt` and returns in **~180 ms** is a clear, reproducible timing-based user enumeration issue (OWASP A07/A04).
4. **Check password-hash consistency:** Hardened auth handlers execute a **dummy `bcrypt`/`argon2` comparison** even when the username does not exist so both paths take identical wall-clock time.
5. **Check HMAC / API-key comparison:** Server-side verification should always use constant-time comparison primitives (`timingSafeEqual` in Node.js, `hmac.compare_digest` in Python, `MessageDigest.isEqual` in Java).

---

## 12.5 Hardening Reference (What "Good" Looks Like)

| Weakness Observed | Modern Hardened Standard |
| :--- | :--- |
| Session/CSRF/reset token < 128 bits or `Math.random()` | CSPRNG (`>= 128–256` bits entropy) |
| Custom AES-ECB or AES-CBC without MAC | **AEAD** (`AES-256-GCM` or `XChaCha20-Poly1305`) with unique random nonce |
| Unsalted MD5/SHA-256 password storage | `Argon2id`, `scrypt`, or `bcrypt` (cost tuned to ~100–300ms) |
| `tokenA === tokenB` string equality | Constant-time equality (`timingSafeEqual` / `compare_digest`) |
| TLS 1.0/1.1 or weak RSA key exchange | TLS 1.2+ (prefer TLS 1.3), HSTS enabled, AEAD cipher suites |
| Unversioned/never-rotated signing keys | Key rotation via `kid`, JWKS publishing, strict key-type allowlists |

---

## Practical Labs

### Lab 12.1: Detecting Deterministic Ciphertext (ECB Indicator) in Comparer
- **Environment:** Local lab or intentionally vulnerable crypto training app.
- **Your Mission:** Identify whether a session cookie uses deterministic block encryption without inspecting source code.
- **Steps:**
  1. Register two test accounts whose usernames share an identical 16-byte prefix (e.g., `AAAAAAAAAAAAAAAA1` and `AAAAAAAAAAAAAAAA2`).
  2. Capture both issued cookies in **Proxy → HTTP history**.
  3. Base64-decode both cookies in **Decoder**, switch to **Hex**, and send both to **Comparer (Bytes mode)**.
  4. Record the exact byte offsets of matching 16-byte blocks vs differing blocks.

### Lab 12.2: Quantifying Session Token Entropy in Sequencer
- **Steps:**
  1. In a local lab (e.g., DVWA / Juice Shop / custom Docker app), capture a response issuing a session cookie.
  2. Right-click → **Send to Sequencer** → collect **1,000 samples**.
  3. Run **Analyze now** and inspect both **Summary** bits of entropy and **Character-level** position plots. Document any fixed prefix or low-entropy segment.

### Lab 12.3: Interleaved Timing Check for Account Enumeration
- **Steps:**
  1. Create a Repeater tab group with **two tabs**: `A` (known test email + wrong password) and `B` (non-existent email + wrong password).
  2. Run **Send group in sequence (separate connections)** 5 times, sending each pair to **Organizer** to record response timings automatically.
  3. Compare median latency of `A` vs `B`. Decide objectively whether the difference exceeds baseline network jitter.

---

## 12.6 Teacher's Corner: Crypto Bugs Without the Scary Math

Whenever I teach cryptography to web testers, half the room braces for college calculus. Good news: **we are not trying to break AES.** Nobody breaks properly used AES-256. We are looking for places where tired engineers put a vault door made of titanium onto a wall made of cardboard!

Four mental pictures will carry you through 95% of crypto reviews:

1. **ECB Mode = Tracing Paper Over Tiles.**
   Imagine encrypting a picture of a penguin in **ECB mode**. Every pure-white square always turns into the *exact same* encrypted tile, and every black square turns into another *exact same* encrypted tile — so the encrypted picture still looks like a penguin! In web apps, if two tokens built from similar usernames show identical 16-byte chunks in **Burp Comparer**, you just spotted deterministic encryption.
2. **CBC Without a MAC = Unsealed Wax Envelope.**
   Think of **CBC** as a scrambled diary that *anyone* can smudge with their thumb. Changing one byte in block 1 cleanly scrambles block 1 when decrypted — *and flips the exact same bit in block 2!* An integrity tag (**HMAC** or **AEAD** like `AES-GCM`) is the tamper-evident seal that makes the server say *"Wait, someone touched this — throw the whole thing away before decrypting!"*
3. **Entropy in Sequencer = Rolling Dice vs Guessing a Birthday.**
   If someone gives you a 4-digit reset code (`0000`–`9999`), that's only ~13 bits of entropy — a joke without strict rate limiting. When a developer generates a session token from `md5(email + current_second)`, it *looks* like intimidating gibberish (`9f86d081...`), yet there are barely any real guesses inside! **Appearance is not randomness.** That's why we let Sequencer run statistical tests instead of trusting our eyes.
4. **Timing Side Channels = The Safe Dial That Clicks Differently.**
   Imagine a safe dial where checking digits `"9-..."` returns immediately (`"Nope, first digit wrong!"` in **1 millisecond**), while checking `"4-..."` moves on to check the second digit (`2 milliseconds`), and checking a real user's login runs a heavy `bcrypt` calculation (**180 milliseconds**). You don't even need a detailed error message — the *stopwatch* gives the secret away!

### Quick Accuracy Check for Your Notes
- **Does Base64 count as encryption?** Never! Base64 is just a **shipping label format** (encoding) so binary data travels safely as text. Anyone can decode it in one click in Burp Inspector — zero key required.
- **Is `len % 16 === 0` proof it's AES?** No, it's a **strong clue**, not proof. A random 32-byte token (256 bits) or an MD5 hash decoded from hex (16 bytes) is *also* divisible by 16! Always verify determinism (repeat the same input twice) before claiming ECB mode.
- **Are `200` ms vs `185` ms in one single trial a timing vulnerability?** No! Network jitter easily swings 15–80 ms. Always interleave `A, B, A, B, A, B` over at least 5–10 pairs and compare **medians** before reporting.

---

## Go Do This Before Moving On

1. **Grab a real session cookie from [OWASP Juice Shop](https://github.com/juice-shop/juice-shop) or [DVWA](https://github.com/digininja/DVWA)**, send it to **Burp Sequencer**, collect **1,000 samples**, and read the actual bit-level charts instead of skimming past them.
2. **Open Burp Decoder** and practice identifying Base64, Base64URL, Hex, URL encoding, and JWTs on 5 random tokens until you recognize them on sight in 2 seconds.
3. **Run the interleaved A/B timing test** (Section 12.4) against a local login form and compute the median difference in a spreadsheet or quick script — train yourself never to trust a single slow response!


