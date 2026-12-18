import { useEffect, useRef } from 'react'
import Globe, { type GlobeInstance } from 'globe.gl'
import type { IssGpData } from '../../services/celestrak.ts'
import type { TrackPoint } from '../../services/orbit.ts'
import { useGlobeViewModel } from './globeViewModel.ts'
import './globeView.css'

const EARTH_RADIUS_KM = 6371

function mountGlobe(host: HTMLDivElement): GlobeInstance {
  return new Globe(host)
    .backgroundColor('#060a10')
    .globeImageUrl(`${import.meta.env.BASE_URL}textures/earth-blue-marble.jpg`)
    .atmosphereColor('#8fd0c6')
    .atmosphereAltitude(0.2)
    .pointLat('lat')
    .pointLng('lng')
    .pointAltitude('alt')
    .pointColor(() => '#fff4cc')
    .pointRadius(2.2)
    .pointsTransitionDuration(0)
    .ringLat('lat')
    .ringLng('lng')
    .ringAltitude('alt')
    .ringColor(() => '#e6b15a')
    .ringMaxRadius(4)
    .ringPropagationSpeed(1.2)
    .ringRepeatPeriod(900)
    .labelLat('labelLat')
    .labelLng('labelLng')
    .labelAltitude('labelAlt')
    .labelText(() => 'ISS')
    .labelColor(() => '#fff4cc')
    .labelSize(6)
    .labelIncludeDot(false)
    .labelsTransitionDuration(0)
    .pathPoints('points')
    .pathPointLat('lat')
    .pathPointLng('lng')
    .pathPointAlt('alt')
    .pathColor(() => '#d8fff6')
    .pathStroke(2.5)
    .pathTransitionDuration(0)
}

function pathData(track: readonly TrackPoint[][]) {
  return track.map((segment) => ({
    points: segment.map((point) => ({
      lat: point.lat,
      lng: point.lng,
      alt: point.altitudeKm / EARTH_RADIUS_KM,
    })),
  }))
}

export function GlobeView({ gp }: { gp: IssGpData | null }) {
  const { position, track } = useGlobeViewModel(gp)
  const hostRef = useRef<HTMLDivElement>(null)
  const globeRef = useRef<GlobeInstance | null>(null)
  const aimed = useRef(false)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const globe = mountGlobe(host)
    globeRef.current = globe
    const fit = () => {
      globe.width(host.clientWidth)
      globe.height(host.clientHeight)
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(host)
    return () => {
      observer.disconnect()
      globe._destructor()
      globeRef.current = null
      aimed.current = false
    }
  }, [])

  useEffect(() => {
    const globe = globeRef.current
    if (!globe) return
    if (!position) {
      globe.pointsData([]).ringsData([]).labelsData([]).pathsData([])
      return
    }
    const alt = position.altitudeKm / EARTH_RADIUS_KM
    // East of the station, so the ground track does not run through the letters.
    let labelLng = position.lng + 10
    if (labelLng > 180) labelLng -= 360
    const marker = {
      lat: position.lat,
      lng: position.lng,
      alt,
      labelLat: position.lat + 1.5,
      labelLng,
      labelAlt: alt + 0.08,
    }
    globe.pointsData([marker]).ringsData([marker]).labelsData([marker]).pathsData(pathData(track))
    if (!aimed.current) {
      globe.pointOfView({ lat: position.lat, lng: position.lng, altitude: 2.2 }, 0)
      aimed.current = true
    }
  }, [position, track])

  return (
    <section className="globe" aria-label="Live ISS">
      <div ref={hostRef} className="globe__stage" />
      <p className="globe__readout">
        {position ? (
          <>
            <span>
              Lat <strong>{position.lat.toFixed(2)}°</strong>
            </span>
            <span>
              Lng <strong>{position.lng.toFixed(2)}°</strong>
            </span>
            <span>
              Alt <strong>{position.altitudeKm.toFixed(1)} km</strong>
            </span>
            <span>
              Speed <strong>{position.velocityKmS.toFixed(2)} km/s</strong>
            </span>
          </>
        ) : (
          'Waiting for the element set.'
        )}
      </p>
    </section>
  )
}
