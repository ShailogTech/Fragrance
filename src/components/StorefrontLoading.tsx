/** Route-shaped placeholders keep the visual language intact during genuine
 * server work, without claiming to show actual product data. */
export function StorefrontLoading({ kind = 'generic' }: { kind?: 'generic' | 'product' | 'collection' }) {
  return <section className="shri-route-stage" data-shri-route-fallback="true" role="status" aria-live="polite">
    <div className="shri-route-stage-header" aria-hidden="true">
      <span className="shri-route-stage-brand">SHRI <small>FRAGRANCE</small></span>
      <span className="shri-skeleton shri-stage-menu"/><span className="shri-skeleton shri-stage-icon"/>
    </div>
    <div className="shri-route-stage-content">
      <p className="shri-route-stage-label"><span className="shri-spinner" aria-hidden="true"/> Preparing your fragrance experience</p>
      <div className={'shri-route-stage-layout shri-route-stage-' + kind} aria-hidden="true">
        {kind === 'collection' ? <><div className="shri-stage-heading"><span className="shri-skeleton"/><span className="shri-skeleton"/></div><div className="shri-stage-collection">{[0,1,2,3].map(i=><div key={i}><span className="shri-skeleton shri-stage-arch"/><span className="shri-skeleton shri-stage-title"/><span className="shri-skeleton shri-stage-short"/></div>)}</div></> :
          <><span className="shri-skeleton shri-stage-arch"/><div className="shri-stage-copy"><span className="shri-skeleton shri-stage-short"/><span className="shri-skeleton shri-stage-title"/><span className="shri-skeleton"/><span className="shri-skeleton"/><span className="shri-skeleton shri-stage-short"/><span className="shri-skeleton shri-stage-button"/></div></>}
      </div>
    </div>
  </section>
}
