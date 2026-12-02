export interface ExportFilenameContext { year: number; quarter: number; regionId: string; gridId?: string | null }

function csvCell(value: unknown) {
  const text = value == null ? '' : String(value)
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export function buildCsv(columns: string[], rows: Array<Record<string, unknown>>) {
  return `\uFEFF${[columns.join(','), ...rows.map((row) => columns.map((column) => csvCell(row[column])).join(','))].join('\r\n')}`
}

export function createExportFilename(kind: string, context: ExportFilenameContext, extension = 'csv') {
  const grid = context.gridId ? `-${context.gridId}` : ''
  return `mosquitoai-${kind}-${context.year}-q${context.quarter}-${context.regionId}${grid}.${extension}`
}

export function isFormalHotspotClass(value: string | undefined) {
  return value === 'hotspot_99' || value === 'hotspot_95'
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export function downloadCsv(columns: string[], rows: Array<Record<string, unknown>>, filename: string) {
  downloadBlob(new Blob([buildCsv(columns, rows)], { type: 'text/csv;charset=utf-8' }), filename)
}
