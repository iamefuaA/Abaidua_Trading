import { useEffect, useMemo, useState } from 'react'
import { useShop } from '../ShopContext'
import { catName, money, stockLeft, visible } from '../lib/shop'
import PlanSection from './PlanSection'

const PAGE = window.matchMedia('(min-width: 900px)').matches ? 30 : 12 // more items on laptops

export function StockLine({ p }) {
  const n = p.stock
  if (n === undefined || n === null || n === '') return null
  if (n <= 0) return <div className="stk out">Out of stock</div>
  return <div className="stk">{n <= 5 ? 'Only ' + n + ' left' : n + ' in stock'}</div>
}

function Tile({ p }) {
  const { mode, openProduct, wishlist, toggleWishlist } = useShop()
  const out = stockLeft(p) <= 0
  const low = Math.min(...p.t.map((t) => t[1]))
  const saved = wishlist.includes(String(p.id))
  return (
    <div className="mc" onClick={() => openProduct(p.id)}>
      <button type="button" className={'wl' + (saved ? ' on' : '')} aria-pressed={saved} aria-label="Save to wishlist"
        onClick={(e) => { e.stopPropagation(); toggleWishlist(p.id) }}>{saved ? '♥' : '♡'}</button>
      <div className={'mi' + (out ? ' out' : '')}>
        {p.img ? <img className="pimg" alt={p.n} src={p.img} loading="lazy" /> : <div className="ph">{p.e}</div>}
        {out && <span className="sold">Sold out</span>}
      </div>
      <div className="mt">
        <h3>{p.n}</h3>
        <div className="mp">{mode === 'r' ? <>{p.was > p.r && <><s className="small">{money(p.was)}</s> </>}{money(p.r)}{p.was > p.r && <span className="save"> {Math.round((1 - p.r / p.was) * 100)}% off</span>}</> : 'From ' + money(low)}</div>
        {mode === 'w' && <div className="small">MOQ {p.moq} pcs</div>}
        <StockLine p={p} />
      </div>
    </div>
  )
}

export default function ShopSection() {
  const { products, mode, setMode, view, setView } = useShop()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('All')
  const [shown, setShown] = useState(PAGE)

  const V = useMemo(() => visible(products).filter((p) => (mode === 'w' ? p.t.length > 0 : p.r > 0)), [products, mode])
  const cats = useMemo(() => { const c = []; V.forEach((p) => { if (!c.includes(catName(p))) c.push(catName(p)) }); return c }, [V])
  const curCat = cat !== 'All' && !cats.includes(cat) ? 'All' : cat
  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return V.filter((p) => (curCat === 'All' || catName(p) === curCat) && (!s || (p.n + ' ' + catName(p) + ' ' + (p.cols || []).join(' ')).toLowerCase().includes(s)))
      .sort((a, b) => (stockLeft(a) <= 0) - (stockLeft(b) <= 0)) // sold-out items go last
  }, [V, curCat, q])
  useEffect(() => { setShown(PAGE) }, [mode, curCat, q])

  const isSave = view === 'save'
  const left = list.length - shown
  return (
    <>
      <section id="shop"><div className="wrap">
        <h2>Shop</h2>
        {!isSave && <p className="sub" id="shopsub">{mode === 'r' ? 'Single items and small orders.' : 'Bulk prices. Pick a quantity to see your price per item before you add to cart.'}</p>}
        <div className="shopbar">
        <div className="tabs">
          <button className={!isSave && mode === 'r' ? 'on' : ''} onClick={() => setMode('r')}>Retail</button>
          <button className={!isSave && mode === 'w' ? 'on' : ''} onClick={() => setMode('w')}>Wholesale</button>
          <button className={isSave ? 'on' : ''} onClick={() => setView('save')}>Save-to-buy</button>
        </div>
        {!isSave && <input className="srch" type="search" aria-label="Search products" placeholder="Search products..." value={q} onChange={(e) => setQ(e.target.value)} />}
        </div>
        {!isSave && (
          <>
            {cats.length > 1 && (
              <div className="chips">
                <button className={'chip' + (curCat === 'All' ? ' on' : '')} onClick={() => setCat('All')}>All ({V.length})</button>
                {cats.map((c) => (
                  <button key={c} className={'chip' + (curCat === c ? ' on' : '')} onClick={() => setCat(c)}>{c} ({V.filter((p) => catName(p) === c).length})</button>
                ))}
              </div>
            )}
            <div className="grid">
              {list.length
                ? list.slice(0, shown).map((p) => <Tile key={p.id} p={p} />)
                : <p className="small" style={{ gridColumn: '1/-1' }}>No products found. Try another search.</p>}
            </div>
            {left > 0 && (
              <div style={{ textAlign: 'center', margin: '18px 0' }}>
                <button className="btn alt" type="button" onClick={() => setShown(shown + PAGE)}>See more items ({left} more)</button>
              </div>
            )}
          </>
        )}
      </div></section>
      {isSave && <PlanSection />}
    </>
  )
}
