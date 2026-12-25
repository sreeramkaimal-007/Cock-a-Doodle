/**
 * Seasonal holiday checks evaluated in the player's local time.
 */

/**
 * Returns true during Christmas week: December 25 through December 31
 * (including Dec 25, 2026 – Dec 31, 2026 and every year thereafter).
 */
export function isChristmasSeason(date: Date = new Date()): boolean {
  return date.getMonth() === 11 && date.getDate() >= 25 && date.getDate() <= 31;
}
