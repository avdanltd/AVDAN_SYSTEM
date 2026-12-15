/** Minimal RFC 4180 reader/writer for the catalogue CSV. Pure, so it can be tested without a browser. */

export const CSV_MAX_BYTES = 1_000_000
export const CSV_MAX_ROWS = 5_000

/** Splits CSV text into rows of cells. Handles BOM, quoted cells, doubled quotes, CRLF/LF/CR and embedded newlines. */
export function parseCsv(input: string): { rows: string[][]; malformed: boolean } {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false
  let malformed = false
  let i = 0
  while (i < text.length) {
    const ch = text[i]!
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"'
          i += 2
          continue
        }
        inQuotes = false
      } else cell += ch
    } else if (ch === '"') {
      // A quote is only legal at the start of a cell.
      if (cell !== '') malformed = true
      inQuotes = true
    } else if (ch === ',') {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += ch
    i += 1
  }
  if (inQuotes) malformed = true
  if (cell !== '' || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  return { rows, malformed }
}

/** Stops a spreadsheet running a cell as a formula (=, +, -, @, tab, carriage return at the start). */
export function neutraliseCell(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
}

function quote(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

export function toCsv(rows: string[][]): string {
  return rows.map((r) => r.map((c) => quote(neutraliseCell(c))).join(',')).join('\r\n') + '\r\n'
}
