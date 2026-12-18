export interface IssGpData {
  objectName: string
  noradCatId: number
  epoch: string
  meanMotion: number
  inclination: number
  eccentricity: number
  revAtEpoch: number
  bstar: number
}

function epochToMs(epochIso: string): number {
  const trimmed = epochIso.trim()
  const iso = /Z|[+-]\d{2}:\d{2}$/.test(trimmed) ? trimmed : `${trimmed}Z`
  const ms = Date.parse(iso)
  if (Number.isNaN(ms)) throw new Error(`Invalid epoch: ${epochIso}`)
  return ms
}

export function parseIssGpCsv(csv: string): IssGpData {
  const [headerLine, dataLine] = csv
    .trim()
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '')
  if (!headerLine || !dataLine) throw new Error('ISS GP CSV is empty')

  const header = headerLine.split(',').map((cell) => cell.trim())
  const row = dataLine.split(',').map((cell) => cell.trim())
  const read = (name: string): string => {
    const index = header.indexOf(name)
    if (index < 0) throw new Error(`Missing column ${name}`)
    return row[index] ?? ''
  }
  const num = (name: string): number => {
    const raw = read(name)
    const value = Number(raw)
    if (raw === '' || !Number.isFinite(value)) throw new Error(`Bad ${name}`)
    return value
  }

  const epoch = read('EPOCH')
  const objectName = read('OBJECT_NAME')
  const noradCatId = num('NORAD_CAT_ID')
  epochToMs(epoch)
  if (objectName === '' || noradCatId !== 25544) {
    throw new Error('ISS GP CSV is missing NORAD 25544')
  }

  return {
    objectName,
    noradCatId,
    epoch,
    meanMotion: num('MEAN_MOTION'),
    inclination: num('INCLINATION'),
    eccentricity: num('ECCENTRICITY'),
    revAtEpoch: num('REV_AT_EPOCH'),
    bstar: num('BSTAR'),
  }
}

export function getElementAgeHours(epochIso: string, now = new Date()): number {
  return (now.getTime() - epochToMs(epochIso)) / (60 * 60 * 1000)
}

export function getSyncFreshness(ageHours: number): 'fresh' | 'aging' | 'stale' {
  if (ageHours <= 12) return 'fresh'
  if (ageHours <= 24) return 'aging'
  return 'stale'
}

export async function fetchIssGp(): Promise<IssGpData> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/iss-gp.csv`)
  if (!response.ok) throw new Error(`ISS GP request failed: ${response.status}`)
  return parseIssGpCsv(await response.text())
}
