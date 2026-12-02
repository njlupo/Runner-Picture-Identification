// One definition of "the same bib" for CSV import, OCR results and lookups.
// "0123", "123", 123 and " 123.0 " all normalize to "123".
export function normalizeBib(value) {
  if (value === null || value === undefined) return null;
  let s = String(value).trim().replace(/\.0+$/, '');
  if (s === '') return null;
  if (/^\d+$/.test(s)) s = s.replace(/^0+(?=\d)/, '');
  return s.toUpperCase();
}

// Values a bib might have been stored as by older imports (zero-padded,
// numeric) — used so lookups still match entries written before normalization.
export function bibLookupCandidates(value) {
  const raw = value === null || value === undefined ? '' : String(value).trim();
  const norm = normalizeBib(value);
  const out = new Set([norm, raw].filter(Boolean));
  if (norm && /^\d+$/.test(norm)) {
    out.add(Number(norm));
    // zero-padded variants up to 5 digits, e.g. "0123", "00123"
    for (let w = norm.length + 1; w <= 5; w++) out.add(norm.padStart(w, '0'));
  }
  return [...out].slice(0, 30); // Firestore 'in' limit
}
