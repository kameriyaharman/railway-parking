// Picks the most likely Indian number plate out of OCR text lines.
// Handles normal plates (JH 09 AK 4521, DL 3C AB 1234) and Bharat series (22 BH 1234 AA),
// and fixes the usual OCR mix-ups by position (O↔0, I↔1, S↔5, B↔8, Z↔2, G↔6).

const TO_DIGIT: Record<string, string> = { O: "0", Q: "0", D: "0", U: "0", I: "1", L: "1", J: "1", T: "1", Z: "2", S: "5", B: "8", G: "6", A: "4" };
const TO_LETTER: Record<string, string> = { "0": "O", "1": "I", "2": "Z", "5": "S", "8": "B", "6": "G", "4": "A", "7": "T" };
const STATES = new Set("AN AP AR AS BR CG CH DD DL DN GA GJ HP HR JH JK KA KL LA LD MH ML MN MP MZ NL OD OR PB PY RJ SK TN TR TS UK UP WB".split(" "));

const digit = (c: string) => (/\d/.test(c) ? c : TO_DIGIT[c] ?? c);
const letter = (c: string) => (/[A-Z]/.test(c) ? c : TO_LETTER[c] ?? c);

/** Format a clean plate string with spaces: JH09AK4521 → "JH 09 AK 4521". */
export function formatPlate(p: string) {
  const bh = p.match(/^(\d{2})(BH)(\d{4})([A-Z]{1,2})$/);
  if (bh) return bh.slice(1).join(" ");
  const m = p.match(/^([A-Z]{2})(\d{1,2})([A-Z]{0,3})(\d{1,4})$/);
  return m ? [m[1], m[2], m[3], m[4]].filter(Boolean).join(" ") : p;
}

/** Try to read a candidate as a plate of a given shape, correcting characters by position. */
export function fit(raw: string): { plate: string; score: number } | null {
  // Bharat series: 2 digits, BH, 4 digits, 1-2 letters
  if (raw.length >= 9 && raw.length <= 10) {
    const c = raw.split("");
    const fixed = [digit(c[0]), digit(c[1]), letter(c[2]), letter(c[3]), ...c.slice(4, 8).map(digit), ...c.slice(8).map(letter)].join("");
    if (/^\d{2}BH\d{4}[A-Z]{1,2}$/.test(fixed)) return { plate: fixed, score: 9 };
  }
  // Standard: SS DD [L]{0,3} NNNN — try every split of the middle letters, keep the best
  let best: { plate: string; score: number } | null = null;
  for (const dLen of [2, 1]) {
    for (let lLen = 3; lLen >= 0; lLen--) {
      const n = raw.length - 2 - dLen - lLen;
      if (n < 1 || n > 4) continue;
      const c = raw.split("");
      const st = letter(c[0]) + letter(c[1]);
      const dd = c.slice(2, 2 + dLen).map(digit).join("");
      const ll = c.slice(2 + dLen, 2 + dLen + lLen).map(letter).join("");
      const nn = c.slice(2 + dLen + lLen).map(digit).join("");
      const plate = st + dd + ll + nn;
      if (!/^[A-Z]{2}$/.test(st) || !/^\d+$/.test(dd) || !/^[A-Z]*$/.test(ll) || !/^\d+$/.test(nn)) continue;
      let score = (STATES.has(st) ? 5 : 0) + (n === 4 ? 3 : 0) + (dLen === 2 ? 1 : 0) + (lLen >= 1 && lLen <= 2 ? 1 : 0);
      // fewer corrections = more trustworthy
      score -= [...raw].filter((ch, i) => ch !== plate[i]).length;
      if (!best || score > best.score) best = { plate, score };
    }
  }
  return best;
}

export function findPlate(lines: string[]): string | null {
  const clean = (x: string) => x.toUpperCase().replace(/IND/g, "").replace(/[^A-Z0-9]/g, "");
  // Plates are often split over two lines (two-row bike plates) — also try neighbouring pairs and everything joined.
  const L = lines.map(clean).filter((x) => x.length >= 2);
  const pool = new Set<string>([...L, ...L.slice(1).map((x, i) => L[i] + x), L.join("")]);
  let best: { plate: string; score: number } | null = null;
  for (const text of pool) {
    for (let len = 11; len >= 7; len--) {
      for (let i = 0; i + len <= text.length; i++) {
        const r = fit(text.slice(i, i + len));
        if (r && (!best || r.score > best.score || (r.score === best.score && r.plate.length > best.plate.length))) best = r;
      }
    }
  }
  return best && best.score >= 4 ? formatPlate(best.plate) : null;
}
