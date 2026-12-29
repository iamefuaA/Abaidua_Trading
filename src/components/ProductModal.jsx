import { useEffect, useState } from 'react'
import { useShop } from '../ShopContext'
import { money, stockLeft, tier } from '../lib/shop'
import { StockLine } from './ShopSection'

function ColourSelect({ p, value, onChange }) {
  const c = p.cols || []
  if (!c.length) return null
  return (
    <label className="small">Colour
      <select className="selectfield" value={value} onChange={(e) => onChange(e.target.value)}>
        {c.map((x) => <option key={x}>{x}</option>)}
      </select>
    </label>
  )
}

function ProductCard({ p }) {
  const { mode, addToCart, inCart, closed, wishlist, toggleWishlist } = useShop()
  const w = mode === 'w'
  const [qtyText, setQtyText] = useState(String(w ? p.moq : 1))
  const [col, setCol] = useState((p.cols || [])[0] || '')
  const [err, setErr] = useState('')
  const q = Math.max(0, parseInt(qtyText, 10) || 0)
  const t = tier(p, q), ok = q >= p.moq
  const out = stockLeft(p) <= 0
  const saved = wishlist.includes(String(p.id))

  const step = (d) => { let n = q + d; if (w && n < p.moq) n = p.moq; setQtyText(String(Math.max(1, n))) }
  const add = () => {
    if (closed) { alert('We are temporarily closed and cannot accept orders right now.'); return }
    if (q < 1) return
    const left = stockLeft(p) - inCart(p.id)
    if (q > left) { setErr(left > 0 ? 'Only ' + left + ' left in stock.' : 'Sorry, this item is out of stock.'); return }
    addToCart(p.id, q, col, mode)
  }

  return (
    <div className="card">
      {p.img && <div className={'mi' + (out ? ' out' : '')}><img className="pimg" alt={p.n} src={p.img} />{out && <span className="sold">Sold out</span>}</div>}
      <div className="pd">
      <div className="top">
        {!p.img && <div className="ic">{p.e}</div>}
        <div><h3>{p.n}</h3>{w ? <span className="moq">MOQ: {p.moq} pcs</span> : <span className="small">Retail price</span>}</div>
      </div>
      {p.desc && <p className="desc">{p.desc.split('\n').map((l, i) => <span key={i}>{i > 0 && <br />}{l}</span>)}</p>}
      <StockLine p={p} />
      {w ? (
        <table><tbody>
          <tr><th>Quantity</th><th>Price each</th></tr>
          {p.t.map((x, i) => { const nx = p.t[i + 1]; return <tr key={i} className={ok && x === t ? 'hit' : ''}><td>{x[0]}{nx ? '–' + (nx[0] - 1) : '+'}</td><td>{money(x[1])}</td></tr> })}
        </tbody></table>
      ) : (
        <div className="price">{p.was > p.r && <><s className="small">{money(p.was)}</s> </>}{money(p.r)}{p.was > p.r && <span className="save"> {Math.round((1 - p.r / p.was) * 100)}% off</span>} <span className="small">each</span></div>
      )}
      <ColourSelect p={p} value={col} onChange={setCol} />
      <div className="q">
        <button onClick={() => step(-1)}>−</button>
        <input type="number" min="1" value={qtyText} onChange={(e) => { setQtyText(e.target.value); setErr('') }} />
        <button onClick={() => step(1)}>+</button>
      </div>
      {w && (
        <>
          <div>
            <div className="price">{money(t[1])} <span className="small">each</span></div>
            <div className="small">{ok && <>Total: <b>{money(t[1] * q)}</b> for {q} pcs{p.r > 0 && <> · <span className="save">save {Math.round((1 - t[1] / p.r) * 100)}% vs retail</span></>}</>}</div>
          </div>
          <div className="warn">{ok ? '' : 'Minimum is ' + p.moq + ' pieces in total (all colours together).'}</div>
        </>
      )}
      <div className="warn">{err}</div>
      <button className="btn" onClick={add} disabled={out || closed}>Add to cart</button>
      <button type="button" className={'btn alt' + (saved ? ' on' : '')} aria-pressed={saved} onClick={() => toggleWishlist(p.id)}>
      {saved ? '♥ Saved to wishlist' : '♡ Save to wishlist'}
      </button>
      </div>
    </div>
  )
}

export default function ProductModal() {
  const { productId, closeProduct, P_, mode } = useShop()
  const p = productId != null ? P_(productId) : null
  useEffect(() => {
    if (!p) return
    const onKey = (e) => { if (e.key === 'Escape') closeProduct() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [p, closeProduct])
  if (!p) return null
  return (
    <div id="pm" className="modal" onClick={(e) => { if (e.target === e.currentTarget) closeProduct() }}>
      <div className="pmi">
        <button className="x" onClick={closeProduct} aria-label="Close">✕</button>
        <ProductCard key={p.id + mode} p={p} />
      </div>
    </div>
  )
}
