// Rebuilds visual lines from PDF text items. pdf.js returns words with x/y positions,
// so items on the same baseline are joined into one line, top to bottom.
const SAME_LINE_TOLERANCE = 2;
const WORD_GAP = 1;

/**
 * @param {Array<{str: string, transform: number[], width?: number, hasEOL?: boolean}>} items
 * @returns {string[]}
 */
export function itemsToLines(items) {
  const rows = [];

  for (const item of items) {
    if (!item || !item.str) continue;
    const y = item.transform[5];
    let row = rows.find((candidate) => Math.abs(candidate.y - y) <= SAME_LINE_TOLERANCE);
    if (!row) {
      row = { y, items: [] };
      rows.push(row);
    }
    row.items.push(item);
  }

  rows.sort((a, b) => b.y - a.y);

  return rows
    .map((row) => {
      const ordered = [...row.items].sort((a, b) => a.transform[4] - b.transform[4]);
      let line = '';
      let lastEnd = null;
      for (const item of ordered) {
        const x = item.transform[4];
        if (lastEnd !== null && x - lastEnd > WORD_GAP && line && !line.endsWith(' ')) line += ' ';
        line += item.str;
        lastEnd = x + (item.width || 0);
      }
      return line.replace(/\s+/g, ' ').trim();
    })
    .filter(Boolean);
}
