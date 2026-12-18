import { describe, expect, it } from 'vitest'
import issGpCsv from '../../public/data/iss-gp.csv?raw'
import { loadIssCatalog } from './satelliteCatalog.ts'

function mockFetch(body: string, status: number): {
  fetchImpl: typeof fetch
  requested: string[]
} {
  const requested: string[] = []
  const fetchImpl = (async (input: RequestInfo | URL) => {
    requested.push(String(input))
    return new Response(body, { status })
  }) as typeof fetch
  return { fetchImpl, requested }
}

describe('loadIssCatalog', () => {
  it('fetches the cached CSV and returns NORAD 25544', async () => {
    const { fetchImpl, requested } = mockFetch(issGpCsv, 200)
    const record = await loadIssCatalog(fetchImpl)

    expect(requested).toEqual([`${import.meta.env.BASE_URL}data/iss-gp.csv`])
    expect(record.objectName).toBe('ISS (ZARYA)')
    expect(record.noradCatId).toBe(25544)
  })

  it('throws when the catalog response is not ok', async () => {
    const { fetchImpl } = mockFetch('nope', 404)
    await expect(loadIssCatalog(fetchImpl)).rejects.toThrow('ISS catalog request failed: 404')
  })

  it('throws when the file has no ISS row', async () => {
    const { fetchImpl } = mockFetch(issGpCsv.replace('25544', '99999'), 200)
    await expect(loadIssCatalog(fetchImpl)).rejects.toThrow(
      'ISS catalog is missing NORAD 25544',
    )
  })
})
