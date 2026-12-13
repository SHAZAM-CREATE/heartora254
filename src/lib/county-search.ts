// Escape ILIKE wildcards so a county name is searched as written.
export function countyFilterPattern(county: string): string {
  return `%${county.trim().replace(/[\\%_]/g, (character) => `\\${character}`)}%`;
}
