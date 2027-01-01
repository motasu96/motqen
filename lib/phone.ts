// Arabic and Persian digits typed on an Arabic keyboard, as 0-9.
export function toLatinDigits(value: string): string {
  return value
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

// A full number (+970567841689) from a dial code and what the person typed,
// which may already include the code. Null when it can't be a phone number.
export function fullPhoneNumber(dialCode: string, typed: string): string | null {
  const code = dialCode.replace(/\D/g, "");
  const text = toLatinDigits(typed).trim();
  if (!/^[+\d\s().-]+$/.test(text)) return null;
  const international = text.startsWith("+") || text.startsWith("00");
  const digits = text.replace(/\D/g, "").replace(/^0+/, "");
  if (international) return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  return digits.length >= 6 && code.length + digits.length <= 15 ? `+${code}${digits}` : null;
}
