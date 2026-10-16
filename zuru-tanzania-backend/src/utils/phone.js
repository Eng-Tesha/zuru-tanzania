// Normalises Tanzanian mobile numbers to 255XXXXXXXXX (no plus sign).
// Accepts: 0712345678, 712345678, +255712345678, 255712345678
function normalizeTzPhone(input) {
  const digits = String(input).replace(/[\s\-()+]/g, '');
  let n = digits;
  if (n.startsWith('255')) n = n.slice(3);
  else if (n.startsWith('0')) n = n.slice(1);
  if (!/^[67]\d{8}$/.test(n)) return null;
  return `255${n}`;
}

module.exports = { normalizeTzPhone };
