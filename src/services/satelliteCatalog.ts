import { parseCelestrakGpCsv, type SatelliteGpRecord } from './celestrakParser.ts'

const ISS_NORAD_ID = 25544

export async function loadIssCatalog(
  fetchImpl: typeof fetch = fetch,
): Promise<SatelliteGpRecord> {
  const response = await fetchImpl(`${import.meta.env.BASE_URL}data/iss-gp.csv`)
  if (!response.ok) {
    throw new Error(`ISS catalog request failed: ${response.status}`)
  }

  const records = parseCelestrakGpCsv(await response.text())
  const iss = records.find((record) => record.noradCatId === ISS_NORAD_ID)
  if (!iss) {
    throw new Error('ISS catalog is missing NORAD 25544')
  }
  return iss
}
