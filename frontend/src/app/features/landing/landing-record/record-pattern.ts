/** How strongly one square of the sample heatmap is coloured: 0 = empty ... 4 = full red. */
export type RecordLevel = 0 | 1 | 2 | 3 | 4;

/** The sample grid is 7 rows (days of a week) by 20 columns (weeks): 140 squares. */
export const RECORD_ROWS = 7;
export const RECORD_COLUMNS = 20;

/**
 * The pattern of the sample heatmap, one digit per square (0 to 4), copied from the design file.
 * The squares are listed column by column: the first 7 digits are the first week, from top to bottom.
 * It is a fixed picture, not data: it does not say anything about any user.
 */
const RECORD_PATTERN =
  '41300000003001001121413031023010003002131004320213012000104111204121422203303402142202400000402001012100003022113130032402400400213001222220';

/**
 * Turns a pattern string into the list of levels the page draws. A pure function: the same input always gives
 * the same output (no Math.random, no dates), so the picture never changes between visits.
 * It throws on a character that is not 0 to 4, so a typo in the pattern fails loudly in the tests.
 */
export function recordLevels(pattern: string = RECORD_PATTERN): RecordLevel[] {
  return Array.from(pattern, (char) => {
    const level = Number(char);
    if (!Number.isInteger(level) || level < 0 || level > 4 || char.trim() === '') {
      throw new Error(`Invalid heatmap level "${char}": expected a digit from 0 to 4`);
    }
    return level as RecordLevel;
  });
}
