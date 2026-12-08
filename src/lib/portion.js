// "1 unidade média (118g)" -> 118. Null when the text states no weight or volume.
export function portionGrams(portionSize) {
  const match = String(portionSize ?? '').match(/(\d+(?:[.,]\d+)?)\s*(?:g|gramas?|ml)\b/i);
  return match ? Number(match[1].replace(',', '.')) : null;
}
