// Entry for make.fun "The Funniest Lazy One-Liner"
// (u-pad1221-the-funniest-lazy-one-liner-f1153ad7).
//
// The joke is in entry.txt next to this file: one line about being
// lazy. This program copies it byte for byte to
// $MAKEFUN_OUTPUT_DIR/entry.txt (default /output/entry.txt), after
// checking the gate: valid UTF-8, 1-200 characters, a single line,
// not blank. No randomness, no network, so every run writes the
// same bytes.
//
// v2: the output folder is created first and proven to be a real
// directory before the write, so a bad output path fails here with a
// clear message instead of dying inside the write call.
// v3: the gate is one named function, checkGate(), called on the text
// before any output work and again on the exact bytes just before the
// write, so a violation fails fast with its rule named and nothing can
// slip through between the first check and the write.
// v4: pipeline overview — read entry.txt as bytes, strict UTF-8 decode,
// round-trip guard (re-encode must reproduce the stored bytes), gate on
// the text, resolve the output directory, create and verify the output
// folder, gate again on the exact bytes, write the raw bytes unchanged,
// read back and compare byte for byte. The guard and the comments are
// the only v4 changes; the entry text and the output bytes are untouched.

import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_CHARS = 200;

const base = dirname(fileURLToPath(import.meta.url));
const jokeFile = join(base, "entry.txt");

function quit(message: string): never {
  console.error(`entry failed: ${message}`);
  process.exit(1);
}

// v3: all gate rules in one named function, each naming the rule it
// enforces, so a bad line fails fast and says exactly what broke.
function checkGate(text: string): void {
  if (text.length === 0) quit("rule empty-entry: entry is empty");
  if (text.length > MAX_CHARS) {
    quit(`rule max-chars: entry is ${text.length} characters, over the ${MAX_CHARS} cap`);
  }
  if (text.trim().length === 0) quit("rule whitespace-only: entry is only white space");
  if (text.includes("\n") || text.includes("\r")) {
    quit("rule single-line: entry must be a single line with no newline in it");
  }
  if (text !== text.trim()) {
    quit("rule no-surrounding-whitespace: entry has leading or trailing white space");
  }
}

// Load the stored joke and require strict UTF-8: the gate counts
// characters, so bytes that fail to decode must never reach the output.
const data = readFileSync(jokeFile);
let joke: string;
try {
  joke = new TextDecoder("utf-8", { fatal: true }).decode(data);
} catch {
  quit("rule valid-utf8: entry.txt is not valid UTF-8");
}

// v4: round-trip guard — re-encoding the decoded text must reproduce the
// exact stored bytes. Decoding cleanly is not enough on its own: a
// decoder can normalise some inputs (a leading byte-order mark becomes
// U+FEFF, which the whitespace rule would then trim away), so the bytes
// that reach the gate must be proven to be the bytes that were stored.
// This never changes the output; it only refuses to proceed when decode
// and encode disagree, before anything is written.
if (!data.equals(Buffer.from(joke, "utf-8"))) {
  quit("rule utf8-round-trip: entry.txt does not round-trip through UTF-8 decode/encode");
}

// Gate, enforced before any output work starts.
checkGate(joke);

// Decide where the graded file goes. An empty MAKEFUN_OUTPUT_DIR is a
// mistake: fail loudly instead of writing somewhere unexpected.
const wanted = process.env.MAKEFUN_OUTPUT_DIR;
if (wanted !== undefined && wanted.trim() === "") {
  quit("MAKEFUN_OUTPUT_DIR is set but empty");
}
const outDir = wanted ?? "/output";
const dest = join(outDir, "entry.txt");

// v2: create the parent folder, then prove it exists and is a directory
// before writing, so a broken path cannot produce a half-written entry.
const parent = dirname(dest);
mkdirSync(parent, { recursive: true });
if (!existsSync(parent)) quit(`output folder ${parent} missing after creation`);
if (!statSync(parent).isDirectory()) quit(`output path ${parent} is not a directory`);

// v3: re-check the gate on the exact bytes about to be written,
// immediately before writing, so nothing can slip through between
// the first check and the write.
checkGate(new TextDecoder("utf-8", { fatal: true }).decode(data));

writeFileSync(dest, data);

// Read back the written file and confirm it matches entry.txt exactly.
const written = readFileSync(dest);
if (!written.equals(data)) quit("written output differs from entry.txt");

console.log(`ok: wrote ${data.length} bytes (${joke.length} chars) to ${dest}`);
