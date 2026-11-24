/** Normalises Nigerian numbers to +234XXXXXXXXXX. Returns null if it doesn't look valid. */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/[^\d+]/g, "");
  let d = digits.startsWith("+") ? digits.slice(1) : digits;
  if (d.startsWith("234")) d = d.slice(3);
  if (d.startsWith("0")) d = d.slice(1);
  if (!/^[789]\d{9}$/.test(d)) return null;
  return `+234${d}`;
}

export function maskPhone(phone: string) {
  return phone.replace(/^(\+234\d{3})\d{4}(\d{3})$/, "$1 ••• $2");
}
