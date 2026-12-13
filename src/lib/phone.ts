// Kenyan mobile numbers in any common form become 07XXXXXXXX / 01XXXXXXXX; anything else is null.
export function normalizeKenyanPhone(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith("254") && digits.length === 12) digits = `0${digits.slice(3)}`;
  if (digits.length === 9 && /^[17]/.test(digits)) digits = `0${digits}`;
  return /^0[17]\d{8}$/.test(digits) ? digits : null;
}
