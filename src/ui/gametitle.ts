import { loadSave } from '../storage';

const ONES = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

/** A count in words up to ninety-nine, in figures past that. */
export function numberWord(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 99) return String(n);
  if (n < 20) return ONES[n];
  return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '');
}

/** The game's name counts the climbs won: Watch Zero, then Watch One, Watch Two and so on. */
export const titleFor = (wins: number): string => `Watch ${numberWord(wins)}`;

/** The name as it stands now, from the roster of relieved pilots. */
export function gameTitle(): string {
  return titleFor(loadSave().reliefs.length);
}

/** Keeps the browser tab's name in step. */
export function applyTitle(): void {
  document.title = gameTitle();
}
