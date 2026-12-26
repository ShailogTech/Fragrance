type Cell = string | number | undefined

function cell(value: Cell): string {
  let text = String(value ?? '')
  // Customer-entered text starting with these runs as a formula in Excel.
  if (typeof value === 'string' && /^\s*[=+\-@\t\r]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

/** Download rows as a CSV file that Excel opens as UTF-8. */
export function downloadCsv(filename: string, rows: Cell[][]): void {
  const csv = '\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
