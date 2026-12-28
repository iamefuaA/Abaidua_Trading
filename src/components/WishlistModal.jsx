import { useShop } from '../ShopContext'
import { money, stockLeft } from '../lib/shop'

export default function WishlistModal() {
  const { wlOpen, setWlOpen, wishlist, toggleWishlist, P_, user, requireSignIn, mode, setMode, setView, openProduct } = useShop()
  if (!wlOpen) return null
  const close = () => setWlOpen(false)
  const list = wishlist.map((i) => P_(i)).filter((p) => p && !p.hide)
  const view = (id) => { close(); const m = P_(id) && !(P_(id).r > 0) ? 'w' : 'r'; if (mode !== m) setMode(m); setView('shop'); setTimeout(() => openProduct(id), 60) }
  return (
    <div id="wlp" className="overlay" onClick={(e) => { if (e.target === e.currentTarget) close() }}>
      <div className="box" role="dialog" aria-modal="true" aria-labelledby="wlt">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 id="wlt" style={{ margin: 0 }}>My wishlist</h2>
          <button type="button" onClick={close} style={{ background: 'none', border: 0, color: 'var(--accent)', cursor: 'pointer', font: 'inherit' }}>Close</button>
        </div>
        <div className="small" style={{ margin: '8px 0' }}>
          {!user && <>Saved on this phone only. <button className="btn alt" type="button" onClick={() => { close(); requireSignIn('#shop') }}>Sign in</button> to keep it on your account.</>}
        </div>
        <div>
          {list.length ? list.map((p) => (
            <div className="wli" key={p.id}>
              {p.img ? <img className="th" alt="" src={p.img} /> : <div className="th">{p.e || '🎁'}</div>}
              <div style={{ flex: 1, minWidth: 0 }}><b>{p.n}</b><div className="small">{p.r > 0 ? money(p.r) : 'Wholesale only'}{stockLeft(p) <= 0 ? ' · Sold out' : ''}</div></div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <button className="btn" type="button" onClick={() => view(p.id)}>View</button>
                <button className="btn alt" type="button" onClick={() => toggleWishlist(p.id)}>Remove</button>
              </div>
            </div>
          )) : <p className="small">No items yet. Tap the ♡ on a product to save it here.</p>}
        </div>
      </div>
    </div>
  )
}
