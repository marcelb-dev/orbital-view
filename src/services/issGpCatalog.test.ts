import { afterEach, describe, expect, it, vi } from 'vitest'
import localCsv from '../../public/data/iss-gp.csv?raw'
import localMeta from '../../public/data/iss-gp-meta.json?raw'
import { parseIssGpCsv } from './celestrak.ts'
import {
  ISS_GP_REMOTE_CSV_URL,
  ISS_GP_REMOTE_META_URL,
  fetchIssGp,
  fetchIssGpCatalog,
  fetchIssGpMeta,
  localIssGpCsvUrl,
  localIssGpMetaUrl,
} from './issGpCatalog.ts'
import { parseIssGpMeta } from './issGpMeta.ts'

const remoteCsv = `OBJECT_NAME,OBJECT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,MEAN_ANOMALY,EPHEMERIS_TYPE,CLASSIFICATION_TYPE,NORAD_CAT_ID,ELEMENT_SET_NO,REV_AT_EPOCH,BSTAR,MEAN_MOTION_DOT,MEAN_MOTION_DDOT
ISS (ZARYA),1998-067A,2026-12-21T06:00:00.000000,15.50111111,.0007001,51.6400,90.0000,160.0000,200.0000,0,U,25544,999,60100,.70000E-4,.310E-4,0`

const remoteMeta = '{"syncedAt":"2026-12-21T14:00:00Z"}'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function jsonResponse(body: string, status = 200): Response {
  return new Response(body, { status })
}

function stubCatalogFetch(
  handler: (url: string, init?: RequestInit) => Response | Promise<Response>,
) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
    handler(String(input), init),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('fetchIssGpCatalog', () => {
  it('loads live ISS GP data and refresh metadata from the orbital-view-data feed first', async () => {
    const fetchMock = stubCatalogFetch((url) => {
      if (url === ISS_GP_REMOTE_CSV_URL) return jsonResponse(remoteCsv)
      if (url === ISS_GP_REMOTE_META_URL) return jsonResponse(remoteMeta)
      throw new Error(`unexpected local request: ${url}`)
    })

    const catalog = await fetchIssGpCatalog()

    expect(catalog.source).toBe('remote')
    expect(catalog.gp).toEqual(parseIssGpCsv(remoteCsv))
    expect(catalog.meta).toEqual(parseIssGpMeta(remoteMeta))
    expect(catalog.gp.epoch).toBe('2026-12-21T06:00:00.000000')
    expect(catalog.meta?.syncedAt).toBe('2026-12-21T14:00:00Z')
    expect(fetchMock.mock.calls.map((call) => String(call[0])).sort()).toEqual(
      [ISS_GP_REMOTE_CSV_URL, ISS_GP_REMOTE_META_URL].sort(),
    )
  })

  it('falls back to the bundled local snapshot when the remote CSV request fails', async () => {
    stubCatalogFetch((url) => {
      if (url === ISS_GP_REMOTE_CSV_URL) return jsonResponse('missing', 404)
      if (url === ISS_GP_REMOTE_META_URL) return jsonResponse(remoteMeta)
      if (url === localIssGpCsvUrl()) return jsonResponse(localCsv)
      if (url === localIssGpMetaUrl()) return jsonResponse(localMeta)
      throw new Error(`unexpected request: ${url}`)
    })

    const catalog = await fetchIssGpCatalog()

    expect(catalog.source).toBe('local')
    expect(catalog.gp).toEqual(parseIssGpCsv(localCsv))
    expect(catalog.meta).toEqual(parseIssGpMeta(localMeta))
    expect(catalog.meta?.syncedAt).toBe(parseIssGpMeta(localMeta).syncedAt)
    expect(catalog.meta?.syncedAt).not.toBe('2026-12-21T14:00:00Z')
  })

  it('falls back to the bundled snapshot when remote CSV data is invalid', async () => {
    stubCatalogFetch((url) => {
      if (url === ISS_GP_REMOTE_CSV_URL) return jsonResponse('not,a,valid,gp,csv')
      if (url === ISS_GP_REMOTE_META_URL) return jsonResponse(remoteMeta)
      if (url === localIssGpCsvUrl()) return jsonResponse(localCsv)
      if (url === localIssGpMetaUrl()) return jsonResponse(localMeta)
      throw new Error(`unexpected request: ${url}`)
    })

    const catalog = await fetchIssGpCatalog()

    expect(catalog.source).toBe('local')
    expect(catalog.gp.noradCatId).toBe(25544)
    expect(catalog.meta).toEqual(parseIssGpMeta(localMeta))
  })

  it('falls back to the bundled snapshot when the remote feed times out', async () => {
    vi.useFakeTimers()
    stubCatalogFetch((url, init) => {
      if (url === ISS_GP_REMOTE_CSV_URL || url === ISS_GP_REMOTE_META_URL) {
        return new Promise((_, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('The operation was aborted.', 'AbortError'))
          })
        })
      }
      if (url === localIssGpCsvUrl()) return jsonResponse(localCsv)
      if (url === localIssGpMetaUrl()) return jsonResponse(localMeta)
      throw new Error(`unexpected request: ${url}`)
    })

    const pending = fetchIssGpCatalog({ timeoutMs: 25 })
    await vi.advanceTimersByTimeAsync(25)
    const catalog = await pending

    expect(catalog.source).toBe('local')
    expect(catalog.gp).toEqual(parseIssGpCsv(localCsv))
    expect(catalog.meta).toEqual(parseIssGpMeta(localMeta))
  })

  it('keeps remote metadata with remote CSV and does not fill gaps from the local snapshot', async () => {
    const fetchMock = stubCatalogFetch((url) => {
      if (url === ISS_GP_REMOTE_CSV_URL) return jsonResponse(remoteCsv)
      if (url === ISS_GP_REMOTE_META_URL) return jsonResponse('{"syncedAt":"nope"}')
      throw new Error(`unexpected local request: ${url}`)
    })

    const catalog = await fetchIssGpCatalog()

    expect(catalog.source).toBe('remote')
    expect(catalog.gp).toEqual(parseIssGpCsv(remoteCsv))
    expect(catalog.meta).toBeNull()
    expect(fetchMock.mock.calls.map((call) => String(call[0]))).not.toContain(localIssGpMetaUrl())
  })

  it('requests the bundled files with BASE_URL after a remote failure', async () => {
    const fetchMock = stubCatalogFetch((url) => {
      if (url.startsWith('https://marcelb-dev.github.io/orbital-view-data/')) {
        return jsonResponse('missing', 503)
      }
      if (url === localIssGpCsvUrl('/orbital-view/')) return jsonResponse(localCsv)
      if (url === localIssGpMetaUrl('/orbital-view/')) return jsonResponse(localMeta)
      throw new Error(`unexpected request: ${url}`)
    })

    await fetchIssGpCatalog({ baseUrl: '/orbital-view/' })

    expect(fetchMock.mock.calls.map((call) => String(call[0]))).toEqual(
      expect.arrayContaining([
        '/orbital-view/data/iss-gp.csv',
        '/orbital-view/data/iss-gp-meta.json',
      ]),
    )
  })
})

describe('shared catalog loaders', () => {
  it('returns remote GP data from fetchIssGp when the live feed succeeds', async () => {
    stubCatalogFetch((url) => {
      if (url === ISS_GP_REMOTE_CSV_URL) return jsonResponse(remoteCsv)
      if (url === ISS_GP_REMOTE_META_URL) return jsonResponse(remoteMeta)
      throw new Error(`unexpected local request: ${url}`)
    })

    await expect(fetchIssGp()).resolves.toEqual(parseIssGpCsv(remoteCsv))
  })

  it('pairs fetchIssGp and fetchIssGpMeta on the same fallback snapshot', async () => {
    stubCatalogFetch((url) => {
      if (url === ISS_GP_REMOTE_CSV_URL) return jsonResponse('missing', 404)
      if (url === ISS_GP_REMOTE_META_URL) return jsonResponse(remoteMeta)
      if (url === localIssGpCsvUrl()) return jsonResponse(localCsv)
      if (url === localIssGpMetaUrl()) return jsonResponse(localMeta)
      throw new Error(`unexpected request: ${url}`)
    })

    const [gp, meta] = await Promise.all([fetchIssGp(), fetchIssGpMeta()])

    expect(gp).toEqual(parseIssGpCsv(localCsv))
    expect(meta).toEqual(parseIssGpMeta(localMeta))
    expect(meta?.syncedAt).not.toBe('2026-12-21T14:00:00Z')
  })

  it('returns null metadata when both remote and local metadata are unavailable', async () => {
    stubCatalogFetch((url) => {
      if (url === ISS_GP_REMOTE_CSV_URL) return jsonResponse(remoteCsv)
      if (url === ISS_GP_REMOTE_META_URL) return jsonResponse('missing', 404)
      throw new Error(`unexpected request: ${url}`)
    })

    await expect(fetchIssGpMeta()).resolves.toBeNull()
  })
})
