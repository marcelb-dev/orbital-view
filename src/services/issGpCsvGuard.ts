import { parseIssGpCsv, type IssGpData } from './celestrak.ts'

export const ISS_GP_CSV_MAX_BYTES = 4096

export function issGpCsvByteLength(csv: string): number {
  return new TextEncoder().encode(csv).byteLength
}

export function nonEmptyCsvLines(csv: string): string[] {
  return csv.split(/\r?\n/).filter((line) => line.trim() !== '')
}

export function validateIssGpCsvForCommit(csv: string): IssGpData {
  const bytes = issGpCsvByteLength(csv)
  if (bytes >= ISS_GP_CSV_MAX_BYTES) {
    throw new Error(`ISS GP CSV exceeds ${ISS_GP_CSV_MAX_BYTES} byte cap (${bytes} bytes)`)
  }

  const lines = nonEmptyCsvLines(csv)
  if (lines.length !== 2) {
    throw new Error(`ISS GP CSV must contain exactly 2 non-empty lines, got ${lines.length}`)
  }

  return parseIssGpCsv(csv)
}
