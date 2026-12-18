import { CATALOG_SYNC_CADENCE, type CatalogStatusState } from './catalogStatusModel.ts'
import './catalogStatusView.css'

export function CatalogStatusView({ catalog }: { catalog: CatalogStatusState }) {
  return (
    <section
      className="catalog"
      aria-labelledby="catalog-sync"
      aria-busy={catalog.kind === 'loading'}
      aria-live="polite"
    >
      <div className="catalog__head">
        <h2 id="catalog-sync">Catalog sync</h2>
        <p>{CATALOG_SYNC_CADENCE}</p>
      </div>

      {catalog.kind === 'loading' ? <p className="catalog__message">Loading elements.</p> : null}

      {catalog.kind === 'error' ? (
        <p className="catalog__message catalog__message--error" role="alert">
          {catalog.message}
        </p>
      ) : null}

      {catalog.kind === 'ready' ? (
        <>
          <p className="catalog__identity">{catalog.identity}</p>
          <div className="catalog__sync">
            <span>Epoch {catalog.epochUtc}</span>
            <span>{catalog.ageLabel}</span>
            <span className="catalog__badge" data-freshness={catalog.freshness}>
              {catalog.freshnessLabel}
            </span>
          </div>
          <dl className="catalog__params">
            {catalog.parameters.map((parameter) => (
              <div key={parameter.label}>
                <dt>{parameter.label}</dt>
                <dd>{parameter.value}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : null}
    </section>
  )
}
