export interface SatelliteGpRecord {
  objectName: string
  objectId: string
  epoch: string
  epochMs: number
  meanMotion: number
  eccentricity: number
  inclination: number
  raOfAscNode: number
  argOfPericenter: number
  meanAnomaly: number
  ephemerisType: number
  classificationType: string
  noradCatId: number
  elementSetNo: number
  revAtEpoch: number
  bstar: number
  meanMotionDot: number
  meanMotionDdot: number
}

export type SyncFreshness = 'fresh' | 'aging' | 'stale'

const REQUIRED_COLUMNS = [
  'OBJECT_NAME',
  'OBJECT_ID',
  'EPOCH',
  'MEAN_MOTION',
  'ECCENTRICITY',
  'INCLINATION',
  'RA_OF_ASC_NODE',
  'ARG_OF_PERICENTER',
  'MEAN_ANOMALY',
  'EPHEMERIS_TYPE',
  'CLASSIFICATION_TYPE',
  'NORAD_CAT_ID',
  'ELEMENT_SET_NO',
  'REV_AT_EPOCH',
  'BSTAR',
  'MEAN_MOTION_DOT',
  'MEAN_MOTION_DDOT',
] as const

type ColumnName = (typeof REQUIRED_COLUMNS)[number]

const ISO_EPOCH =
  /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?)(Z|[+-]\d{2}:\d{2})?$/

const FRESH_MAX_HOURS = 12
const AGING_MAX_HOURS = 24
const HOUR_MS = 60 * 60 * 1000

function epochToUtcMs(epochIso: string, lineNumber?: number): number {
  const where = lineNumber === undefined ? '' : ` on line ${lineNumber}`
  const trimmed = epochIso.trim()
  const match = ISO_EPOCH.exec(trimmed)
  if (!match) {
    throw new Error(`Invalid ISO epoch: ${epochIso}${where}`)
  }
  // CelesTrak epochs are UTC and usually omit Z. Date.parse would treat that as local time.
  const iso = match[2] ? trimmed : `${match[1]}Z`
  const epochMs = Date.parse(iso)
  if (Number.isNaN(epochMs)) {
    throw new Error(`Invalid ISO epoch: ${epochIso}${where}`)
  }
  return epochMs
}

export function computeElementAgeHours(epochIso: string, nowMs = Date.now()): number {
  return (nowMs - epochToUtcMs(epochIso)) / HOUR_MS
}

export function classifySyncFreshness(ageHours: number): SyncFreshness {
  if (!Number.isFinite(ageHours)) {
    throw new Error(`Invalid element age: ${String(ageHours)}`)
  }
  if (ageHours <= FRESH_MAX_HOURS) {
    return 'fresh'
  }
  if (ageHours <= AGING_MAX_HOURS) {
    return 'aging'
  }
  return 'stale'
}

function splitCsvLine(line: string): string[] {
  return line.split(',').map((field) => field.trim())
}

function columnIndex(columns: ReadonlyMap<string, number>, name: ColumnName): number {
  const index = columns.get(name)
  if (index === undefined) {
    throw new Error(`Missing required columns: ${name}`)
  }
  return index
}

function requireText(value: string, column: ColumnName, lineNumber: number): string {
  if (value === '') {
    throw new Error(`Empty ${column} on line ${lineNumber}`)
  }
  return value
}

function parseFinite(value: string, column: ColumnName, lineNumber: number): number {
  if (value === '') {
    throw new Error(`Empty ${column} on line ${lineNumber}`)
  }
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) {
    throw new Error(`Non-finite ${column} on line ${lineNumber}: ${value}`)
  }
  return parsed
}

interface CsvRow {
  lineNumber: number
  fields: string[]
}

function parseRecord(
  row: CsvRow,
  columnCount: number,
  columns: ReadonlyMap<string, number>,
): SatelliteGpRecord {
  if (row.fields.length !== columnCount) {
    throw new Error(
      `Column count mismatch on line ${row.lineNumber}: expected ${columnCount}, got ${row.fields.length}`,
    )
  }

  const read = (column: ColumnName): string => row.fields[columnIndex(columns, column)] ?? ''
  const epoch = requireText(read('EPOCH'), 'EPOCH', row.lineNumber)

  return {
    objectName: requireText(read('OBJECT_NAME'), 'OBJECT_NAME', row.lineNumber),
    objectId: requireText(read('OBJECT_ID'), 'OBJECT_ID', row.lineNumber),
    epoch,
    epochMs: epochToUtcMs(epoch, row.lineNumber),
    meanMotion: parseFinite(read('MEAN_MOTION'), 'MEAN_MOTION', row.lineNumber),
    eccentricity: parseFinite(read('ECCENTRICITY'), 'ECCENTRICITY', row.lineNumber),
    inclination: parseFinite(read('INCLINATION'), 'INCLINATION', row.lineNumber),
    raOfAscNode: parseFinite(read('RA_OF_ASC_NODE'), 'RA_OF_ASC_NODE', row.lineNumber),
    argOfPericenter: parseFinite(read('ARG_OF_PERICENTER'), 'ARG_OF_PERICENTER', row.lineNumber),
    meanAnomaly: parseFinite(read('MEAN_ANOMALY'), 'MEAN_ANOMALY', row.lineNumber),
    ephemerisType: parseFinite(read('EPHEMERIS_TYPE'), 'EPHEMERIS_TYPE', row.lineNumber),
    classificationType: requireText(
      read('CLASSIFICATION_TYPE'),
      'CLASSIFICATION_TYPE',
      row.lineNumber,
    ),
    noradCatId: parseFinite(read('NORAD_CAT_ID'), 'NORAD_CAT_ID', row.lineNumber),
    elementSetNo: parseFinite(read('ELEMENT_SET_NO'), 'ELEMENT_SET_NO', row.lineNumber),
    revAtEpoch: parseFinite(read('REV_AT_EPOCH'), 'REV_AT_EPOCH', row.lineNumber),
    bstar: parseFinite(read('BSTAR'), 'BSTAR', row.lineNumber),
    meanMotionDot: parseFinite(read('MEAN_MOTION_DOT'), 'MEAN_MOTION_DOT', row.lineNumber),
    meanMotionDdot: parseFinite(read('MEAN_MOTION_DDOT'), 'MEAN_MOTION_DDOT', row.lineNumber),
  }
}

export function parseCelestrakGpCsv(csvText: string): SatelliteGpRecord[] {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')

  const table: CsvRow[] = []
  for (let index = 0; index < lines.length; index += 1) {
    const fields = splitCsvLine(lines[index] ?? '')
    if (fields.every((field) => field === '')) {
      continue
    }
    table.push({ lineNumber: index + 1, fields })
  }

  const header = table[0]
  if (!header) {
    throw new Error('CelesTrak GP CSV is empty')
  }

  const columns = new Map<string, number>()
  header.fields.forEach((name, index) => {
    columns.set(name, index)
  })

  const missing = REQUIRED_COLUMNS.filter((column) => !columns.has(column))
  if (missing.length > 0) {
    throw new Error(`Missing required columns: ${missing.join(', ')}`)
  }

  return table
    .slice(1)
    .map((row) => parseRecord(row, header.fields.length, columns))
}
