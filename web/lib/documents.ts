const PREFIX: { pattern: RegExp; kind: "quote" | "order" | "invoice" }[] = [
  { pattern: /^QUOTE-/i, kind: "quote" },
  { pattern: /^ORDER-/i, kind: "order" },
  { pattern: /^INV-/i, kind: "invoice" },
];

const WORD = {
  quote: "Nabídka",
  order: "Zakázka",
  invoice: "Faktura",
  calculation: "Kalkulace",
} as const;

export function numberSequence(number: string) {
  for (const item of PREFIX) {
    if (item.pattern.test(number)) return number.replace(item.pattern, "");
  }
  return number;
}

export function documentHeading(kind: keyof typeof WORD, number: string) {
  return `${WORD[kind]} ${numberSequence(number)}`;
}

export function czechDocumentLabel(label: string) {
  return label
    .replace(/^QUOTE-/i, "Nabídka ")
    .replace(/^ORDER-/i, "Zakázka ")
    .replace(/^INV-/i, "Faktura ");
}
