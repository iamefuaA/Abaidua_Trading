import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { cloud, authLink } from './lib/supabase'
import { fetchStorefront, verifyPayment } from './lib/services'
import { CUR, initialProducts, initialSettings, tier } from './lib/shop'

const ShopCtx = createContext(null)
export const useShop = () => useContext(ShopCtx)

const CART_KEY = 'at_cart'
const WL_KEY = 'at_wl'
const AFTER_KEY = 'at_after'

function readJSON(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v == null ? fallback : v } catch (e) { return fallback }
}
function writeJSON(key, v) { try { localStorage.setItem(key, JSON.stringify(v)) } catch (e) { /* ignore */ } }

export function ShopProvider({ children }) {
  const [products, setProducts] = useState(initialProducts)
  const [settings, setSettings] = useState(initialSettings)
  const [ready, setReady] = useState(false) // the live catalogue has answered (or failed to)
  const [live, setLive] = useState(false) // products are the live ones, not the built-in list
  const [mode, setModeState] = useState('r')
  const [view, setView] = useState(() => (location.hash === '#save' ? 'save' : 'shop'))
  const [cart, setCart] = useState(() => {
    const saved = readJSON(CART_KEY, [])
    return Array.isArray(saved) ? saved.filter((c) => c && c.id && c.q > 0).map((c) => ({ id: c.id, m: c.m === 'w' ? 'w' : 'r', q: Math.floor(c.q), col: c.col || '' })) : []
  })
  const [user, setUser] = useState(null)
  const [authKnown, setAuthKnown] = useState(false)
  const [productId, setProductId] = useState(null)
  const [toastOn, setToastOn] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(() => location.hash === '#cart')
  const [acct, setAcct] = useState({ open: false, mode: 'signin', msg: '', ok: false })
  const [wlOpen, setWlOpen] = useState(false)
  const [wishlist, setWishlist] = useState(() => { const v = readJSON(WL_KEY, []); return Array.isArray(v) ? v.map(String) : [] })
  const [wlToast, setWlToast] = useState('')
  const [policies, setPolicies] = useState([])
  const toastTimer = useRef(), wlTimer = useRef(), wlHinted = useRef(false)

  const P_ = useCallback((id) => products.find((p) => String(p.id) === String(id)), [products])
  const closed = !!settings.tempClosed

  /* ---------- catalogue ---------- */
  const loadStorefront = useCallback(async () => {
    const r = await fetchStorefront()
    if (r.settings) setSettings(r.settings)
    if (r.products) { setProducts(r.products); setLive(true) }
    return r
  }, [])
  useEffect(() => { loadStorefront().catch((e) => console.warn('Could not load shop data', e)).finally(() => setReady(true)) }, [loadStorefront])

  // Drop cart lines for products that no longer exist. Wait for the live list: the built-in one
  // does not have newer products, so checking against it would empty people's carts on refresh.
  useEffect(() => { if (live) setCart((c) => { const k = c.filter((x) => P_(x.id)); return k.length === c.length ? c : k }) }, [P_, live])
  useEffect(() => { writeJSON(CART_KEY, cart.map((c) => ({ id: c.id, m: c.m, q: c.q, col: c.col }))) }, [cart])

  /* ---------- policies (footer links, drawer, cart note) ---------- */
  useEffect(() => {
    cloud.from('policies').select('slug,title,sort_order').eq('visible', true).order('sort_order').then((r) => {
      if (!r.error && r.data) setPolicies(r.data)
    })
  }, [])

  /* ---------- cart ---------- */
  const inCart = useCallback((id) => cart.filter((c) => c.id === id).reduce((a, x) => a + x.q, 0), [cart])
  const lineTotalQty = useCallback((c) => cart.filter((x) => x.id === c.id && x.m === c.m).reduce((a, x) => a + x.q, 0), [cart])
  // An item whose product is not loaded yet (or was removed from the shop) counts as 0 instead of crashing the page.
  const unit = useCallback((c) => { const p = P_(c.id); if (!p) return 0; return c.m === 'w' ? tier(p, lineTotalQty(c))[1] : p.r }, [P_, lineTotalQty])
  const addToCart = useCallback((id, q, col, m) => {
    setCart((cur) => {
      const e = cur.find((c) => c.id === id && c.m === m && c.col === col)
      if (e) return cur.map((c) => (c === e ? { ...c, q: c.q + q } : c))
      return [...cur, { id, m, q, col }]
    })
    setProductId(null)
    setToastOn(true)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToastOn(false), 5000)
  }, [])
  const removeFromCart = (i) => setCart((c) => c.filter((_, k) => k !== i))
  const clearCart = () => setCart([])

  /* ---------- views and scrolling ---------- */
  const setMode = (m) => { setModeState(m); setView('shop') }
  /* The cart is its own page that opens over the shop. It gets a #cart address so the
     phone's back button closes it. */
  const openCart = useCallback(() => {
    setCartOpen(true)
    if (location.hash !== '#cart') history.pushState({ cart: true }, '', '#cart')
  }, [])
  const closeCart = useCallback(() => {
    if (location.hash === '#cart' && history.state && history.state.cart) { history.back(); return }
    setCartOpen(false)
    if (location.hash === '#cart') history.replaceState(null, '', location.pathname + location.search)
  }, [])
  useEffect(() => {
    const onPop = () => setCartOpen(location.hash === '#cart')
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const goSection = useCallback((sel) => {
    if (sel === '#cart') { openCart(); return }
    if (location.hash === '#cart') closeCart()
    else setCartOpen(false)
    setView(sel === '#save' ? 'save' : 'shop')
    setTimeout(() => {
      const el = document.querySelector(sel === '#save' ? '#shop' : sel)
      if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 30)
  }, [openCart, closeCart])

  /* ---------- account ---------- */
  const refreshUser = useCallback(async () => {
    const s = await cloud.auth.getSession()
    const u = s.data && s.data.session ? s.data.session.user : null
    setUser(u); setAuthKnown(true)
    return u
  }, [])
  const openAcct = useCallback(async (opts = {}) => {
    const u = await refreshUser()
    setAcct((a) => ({ open: true, mode: opts.mode || (a.mode === 'reset' ? 'reset' : u ? 'orders' : a.mode === 'signup' ? 'signup' : 'signin'), msg: opts.msg || '', ok: !!opts.ok }))
  }, [refreshUser])
  const closeAcct = () => { setAcct((a) => ({ ...a, open: false })); try { localStorage.removeItem(AFTER_KEY) } catch (e) { /* ignore */ } }
  const requireSignIn = useCallback((dest) => {
    try { localStorage.setItem(AFTER_KEY, dest || '#cart') } catch (e) { /* ignore */ }
    openAcct({ mode: 'signin', msg: 'Please sign in or create an account to place your order. Your cart will be waiting for you.', ok: true })
  }, [openAcct])
  /** After signing in: return to where the customer was going, or show their orders. */
  const afterSignIn = useCallback(() => {
    let d = null
    try { d = localStorage.getItem(AFTER_KEY) } catch (e) { /* ignore */ }
    if (d) {
      try { localStorage.removeItem(AFTER_KEY) } catch (e) { /* ignore */ }
      setAcct((a) => ({ ...a, open: false }))
      setTimeout(() => goSection(d), 50)
    } else setAcct((a) => ({ ...a, open: true, mode: 'orders', msg: '' }))
  }, [goSection])
  /** Runs fn only for signed-in customers; otherwise asks them to sign in first. */
  const withSignIn = useCallback(async (dest, fn) => {
    let u = user
    if (!authKnown) u = await refreshUser()
    if (!u) { requireSignIn(dest); return }
    return fn(u)
  }, [user, authKnown, refreshUser, requireSignIn])

  /* ---------- wishlist ---------- */
  useEffect(() => { writeJSON(WL_KEY, wishlist) }, [wishlist])
  const showWlToast = (t) => { setWlToast(t); clearTimeout(wlTimer.current); wlTimer.current = setTimeout(() => setWlToast(''), 2800) }
  const toggleWishlist = useCallback(async (id) => {
    id = String(id)
    const on = !wishlist.includes(id)
    setWishlist((w) => (on ? [...w.filter((x) => x !== id), id] : w.filter((x) => x !== id)))
    if (user) {
      try {
        if (on) await cloud.from('wishlist').upsert({ user_id: user.id, product_id: id }, { onConflict: 'user_id,product_id' })
        else await cloud.from('wishlist').delete().eq('user_id', user.id).eq('product_id', id)
      } catch (e) { /* ignore */ }
    } else if (on && !wlHinted.current) { wlHinted.current = true; showWlToast('Saved on this phone. Sign in to keep your wishlist on your account.') }
  }, [wishlist, user])
  const syncWishlist = useCallback(async (u) => {
    if (!u) return
    try {
      const local = readJSON(WL_KEY, [])
      if (local.length) await cloud.from('wishlist').upsert(local.map((i) => ({ user_id: u.id, product_id: String(i) })), { onConflict: 'user_id,product_id' })
      const r = await cloud.from('wishlist').select('product_id').eq('user_id', u.id)
      if (!r.error) setWishlist((r.data || []).map((x) => String(x.product_id)))
    } catch (e) { /* ignore */ }
  }, [])

  /* ---------- auth events ---------- */
  useEffect(() => {
    refreshUser()
    if (authLink.recovery && !authLink.failed) setAcct({ open: true, mode: 'reset', msg: '', ok: false })
    if (authLink.failed) setAcct({ open: true, mode: 'signin', msg: 'That email link has expired or was already used. Enter your email, then tap "Resend confirmation email" or "Forgot password?".', ok: false })
    const { data } = cloud.auth.onAuthStateChange((ev) => {
      setTimeout(async () => {
        if (ev === 'PASSWORD_RECOVERY') { setAcct({ open: true, mode: 'reset', msg: '', ok: false }); return }
        const u = await refreshUser()
        if (ev === 'SIGNED_OUT') setWishlist([])
        if ((ev === 'SIGNED_IN' || ev === 'INITIAL_SESSION') && u) syncWishlist(u)
      }, 0)
    })
    return () => data.subscription.unsubscribe()
  }, [refreshUser, syncWishlist])

  /* ---------- returning from Paystack ---------- */
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('payment') !== 'complete') return
    const ref = params.get('reference')
    if (!ref) return
    ;(async () => {
      try {
        const result = await verifyPayment(ref)
        if (result.error || !result.data || !result.data.success) {
          alert('We could not confirm your payment yet' + (result.data && result.data.error ? ' (' + result.data.error + ')' : '') + '. Please contact us before paying again.')
          return
        }
        const d = result.data
        if (!d.plan) clearCart()
        alert(d.plan
          ? 'Payment confirmed! ' + (d.order_number ? 'Order AT-' + d.order_number + '. ' : '') + 'Paid so far: ' + CUR + Number(d.paid).toFixed(2) + '. ' + (d.balance > 0 ? 'Remaining balance: ' + CUR + Number(d.balance).toFixed(2) + '.' : 'Your plan is fully paid. Thank you!')
          : 'Payment confirmed! Thank you for your order.' + (d.order_number ? ' Your order number is AT-' + d.order_number + '.' : ''))
        if (d.plan) setTimeout(() => openAcct(), 300)
        window.history.replaceState({}, document.title, window.location.pathname)
      } catch (error) {
        alert('Payment verification could not be completed. Please contact us with your payment reference.')
      }
    })()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const value = useMemo(() => ({
    products, ready, setProducts, settings, setSettings, loadStorefront, P_, closed,
    mode, setMode, view, setView, goSection,
    cart, addToCart, removeFromCart, clearCart, inCart, unit, lineTotalQty,
    productId, openProduct: setProductId, closeProduct: () => setProductId(null),
    toastOn, hideToast: () => setToastOn(false),
    drawerOpen, setDrawerOpen,
    cartOpen, openCart, closeCart,
    user, authKnown, refreshUser, acct, setAcct, openAcct, closeAcct, requireSignIn, afterSignIn, withSignIn,
    wishlist, toggleWishlist, wlOpen, setWlOpen, wlToast,
    policies,
  }), [products, settings, ready, loadStorefront, P_, closed, mode, view, goSection, cart, addToCart, inCart, unit, lineTotalQty, productId, toastOn, drawerOpen, cartOpen, openCart, closeCart, user, authKnown, refreshUser, acct, openAcct, requireSignIn, afterSignIn, withSignIn, wishlist, toggleWishlist, wlOpen, wlToast, policies])

  return <ShopCtx.Provider value={value}>{children}</ShopCtx.Provider>
}
