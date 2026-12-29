import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseIssGpCsv } from './celestrak.ts'
import { ISS_GP_REMOTE_CSV_URL, ISS_GP_REMOTE_META_URL } from './issGpCatalog.ts'
import { parseIssGpMeta } from './issGpMeta.ts'
import {
  fetchRemoteIssGpMeta,
  isNewerIssGpEpoch,
  isNewerIssGpMeta,
  refreshIssGpCatalogIfNewer,
} from './issGpRefresh.ts'

const loadedCsv = `OBJECT_NAME,OBJECT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,MEAN_ANOMALY,EPHEMERIS_TYPE,CLASSIFICATION_TYPE,NORAD_CAT_ID,ELEMENT_SET_NO,REV_AT_EPOCH,BSTAR,MEAN_MOTION_DOT,MEAN_MOTION_DDOT
ISS (ZARYA),1998-067A,2026-12-21T06:00:00.000000,15.50111111,.0007001,51.6400,90.0000,160.0000,200.0000,0,U,25544,999,60100,.70000E-4,.310E-4,0`

const newerCsv = `OBJECT_NAME,OBJECT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,MEAN_ANOMALY,EPHEMERIS_TYPE,CLASSIFICATION_TYPE,NORAD_CAT_ID,ELEMENT_SET_NO,REV_AT_EPOCH,BSTAR,MEAN_MOTION_DOT,MEAN_MOTION_DDOT
ISS (ZARYA),1998-067A,2026-12-21T12:00:00.000000,15.50222222,.0007102,51.6410,91.0000,161.0000,201.0000,0,U,25544,999,60104,.71000E-4,.320E-4,0`

const loadedMeta = '{"syncedAt":"2026-12-21T14:00:00Z"}'
const newerMeta = '{"syncedAt":"2026-12-21T20:00:00Z"}'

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

describe('isNewerIssGpMeta', () => {
  it('treats a later fetched time as newer catalog data', () => {
    expect(isNewerIssGpMeta(parseIssGpMeta(loadedMeta), parseIssGpMeta(newerMeta))).toBe(true)
    expect(isNewerIssGpMeta(parseIssGpMeta(newerMeta), parseIssGpMeta(loadedMeta))).toBe(false)
    expect(isNewerIssGpMeta(parseIssGpMeta(loadedMeta), parseIssGpMeta(loadedMeta))).toBe(false)
    expect(isNewerIssGpMeta(null, parseIssGpMeta(loadedMeta))).toBe(true)
  })
})

describe('isNewerIssGpEpoch', () => {
  it('treats a later element-set epoch as newer orbital data', () => {
    expect(isNewerIssGpEpoch(parseIssGpCsv(loadedCsv), parseIssGpCsv(newerCsv))).toBe(true)
    expect(isNewerIssGpEpoch(parseIssGpCsv(newerCsv), parseIssGpCsv(loadedCsv))).toBe(false)
    expect(isNewerIssGpEpoch(null, parseIssGpCsv(loadedCsv))).toBe(true)
  })
})

describe('refreshIssGpCatalogIfNewer', () => {
  it('checks metadata on the published URL without cache-busting or no-store', async () => {
    const fetchMock = stubCatalogFetch((url) => {
      if (url === ISS_GP_REMOTE_META_URL) return jsonResponse(loadedMeta)
      throw new Error(`unexpected request: ${url}`)
    })

    await expect(
      refreshIssGpCatalogIfNewer({
        gp: parseIssGpCsv(loadedCsv),
        meta: parseIssGpMeta(loadedMeta),
      }),
    ).resolves.toBeNull()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(ISS_GP_REMOTE_META_URL)
    expect(String(fetchMock.mock.calls[0]?.[0])).not.toContain('?')
    const init = fetchMock.mock.calls[0]?.[1]
    expect(init?.cache).toBeUndefined()
    expect(init?.cache).not.toBe('no-store')
  })

  it('fetches the CSV and returns newer elements when metadata is newer', async () => {
    const fetchMock = stubCatalogFetch((url) => {
      if (url === ISS_GP_REMOTE_META_URL) return jsonResponse(newerMeta)
      if (url === ISS_GP_REMOTE_CSV_URL) return jsonResponse(newerCsv)
      throw new Error(`unexpected request: ${url}`)
    })

    await expect(
      refreshIssGpCatalogIfNewer({
        gp: parseIssGpCsv(loadedCsv),
        meta: parseIssGpMeta(loadedMeta),
      }),
    ).resolves.toEqual({
      gp: parseIssGpCsv(newerCsv),
      meta: parseIssGpMeta(newerMeta),
    })

    expect(fetchMock.mock.calls.map((call) => String(call[0]))).toEqual([
      ISS_GP_REMOTE_META_URL,
      ISS_GP_REMOTE_CSV_URL,
    ])
    expect(fetchMock.mock.calls.every((call) => !String(call[0]).includes('?'))).toBe(true)
    expect(fetchMock.mock.calls.every((call) => call[1]?.cache !== 'no-store')).toBe(true)
  })

  it('does not fetch the CSV when metadata is unchanged', async () => {
    const fetchMock = stubCatalogFetch((url) => {
      if (url === ISS_GP_REMOTE_META_URL) return jsonResponse(loadedMeta)
      if (url === ISS_GP_REMOTE_CSV_URL) return jsonResponse(newerCsv)
      throw new Error(`unexpected request: ${url}`)
    })

    await expect(
      refreshIssGpCatalogIfNewer({
        gp: parseIssGpCsv(loadedCsv),
        meta: parseIssGpMeta(loadedMeta),
      }),
    ).resolves.toBeNull()

    expect(fetchMock.mock.calls.map((call) => String(call[0]))).toEqual([ISS_GP_REMOTE_META_URL])
  })

  it('throws on a network error or a bad metadata response', async () => {
    stubCatalogFetch(() => {
      throw new Error('network down')
    })
    await expect(
      refreshIssGpCatalogIfNewer({
        gp: parseIssGpCsv(loadedCsv),
        meta: parseIssGpMeta(loadedMeta),
      }),
    ).rejects.toThrow('network down')

    stubCatalogFetch((url) => {
      if (url === ISS_GP_REMOTE_META_URL) return jsonResponse('{"syncedAt":"nope"}')
      throw new Error(`unexpected request: ${url}`)
    })
    await expect(
      refreshIssGpCatalogIfNewer({
        gp: parseIssGpCsv(loadedCsv),
        meta: parseIssGpMeta(loadedMeta),
      }),
    ).rejects.toThrow('Invalid syncedAt: nope')
  })

  it('throws when newer metadata is followed by an invalid CSV', async () => {
    stubCatalogFetch((url) => {
      if (url === ISS_GP_REMOTE_META_URL) return jsonResponse(newerMeta)
      if (url === ISS_GP_REMOTE_CSV_URL) return jsonResponse('not,a,valid,gp,csv')
      throw new Error(`unexpected request: ${url}`)
    })

    await expect(
      refreshIssGpCatalogIfNewer({
        gp: parseIssGpCsv(loadedCsv),
        meta: parseIssGpMeta(loadedMeta),
      }),
    ).rejects.toThrow()
  })
})

describe('fetchRemoteIssGpMeta', () => {
  it('reads syncedAt from the published metadata file', async () => {
    stubCatalogFetch((url) => {
      if (url === ISS_GP_REMOTE_META_URL) return jsonResponse(newerMeta)
      throw new Error(`unexpected request: ${url}`)
    })

    await expect(fetchRemoteIssGpMeta()).resolves.toEqual(parseIssGpMeta(newerMeta))
  })
})
