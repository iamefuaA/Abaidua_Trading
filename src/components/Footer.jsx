import { Fragment } from 'react'
import { useShop } from '../ShopContext'

export default function Footer() {
  const { policies } = useShop()
  return (
    <footer><div className="wrap">
      <div className="small" style={{ marginBottom: 6 }}>Souvenirs &amp; kitchenware · Retail &amp; wholesale</div>
      <div id="plinks" className="small" style={{ marginBottom: 8 }}>
        {policies.map((p, i) => (
          <Fragment key={p.slug}>{i > 0 && ' · '}<a href={'policies.html#' + encodeURIComponent(p.slug)}>{p.title}</a></Fragment>
        ))}
      </div>
      © 2026 Abaidua Trading Enterprise. All rights reserved.
    </div></footer>
  )
}
