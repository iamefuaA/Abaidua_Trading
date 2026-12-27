import { useCallback, useEffect, useRef, useState } from 'react'
import { ShopProvider, useShop } from '../ShopContext'
import { cloud } from '../lib/supabase'
import { seedProductsIfEmpty } from '../lib/services'
import { PrintProvider } from './print'
import SignIn from './SignIn'
import Overview from './Overview'
import Orders from './Orders'
import PrintOrders, { usePrintOrders } from './PrintOrders'
import Products from './Products'
import Settings from './Settings'
import Plans from './Plans'
import SaveItems from './SaveItems'
import Policies from './Policies'
import StatusBar from '../components/StatusBar'

const TILES = [['overview', '📊', 'Overview'], ['orders', '📋', 'Orders'], ['products', '🛍️', 'Products'], ['saveitems', '🏷️', 'Save-to-buy items'], ['plans', '💰', 'Save-to-buy plans'], ['print', '🖨️', 'Print orders'], ['policies', '📄', 'Policies & pages'], ['settings', '⚙️', 'Shop settings']]
const TITLES = { overview: 'Overview', orders: 'Customer orders', print: 'Print orders', policies: 'Policies & pages', products: 'Products', settings: 'Shop settings', plans: 'Save-to-buy plans', saveitems: 'Save-to-buy items' }

function Dashboard({ onLogout, seedMsg }) {
  // nav.key changes on every move, so choosing a page always opens it fresh.
  const [nav, setNav] = useState({ view: 'overview', key: 0 })
  const [menu, setMenu] = useState(false)
  const unsaved = useRef(false)
  const printOrders = usePrintOrders()
  const { view } = nav
  const leaveOk = () => !unsaved.current || confirm('Leave without saving? Your changes will be lost.')
  const go = (v, extra = {}) => {
    if (!leaveOk()) return
    unsaved.current = false
    setMenu(false)
    setNav((n) => ({ view: v, key: n.key + 1, ...extra })); window.scrollTo(0, 0)
  }
  const printOne = async (id) => { const m = await printOrders(id); if (m) alert(m) }
  return (
    <div id="cloudAdmin">
      <div className="adminrow admhead">
        <h2 style={{ margin: 0 }}>{TITLES[view]}</h2>
        <div className="adminrow" style={{ margin: 0 }}>
          <button className="btn admmenu" type="button" aria-expanded={menu} aria-controls="admNav" onClick={() => setMenu(!menu)}>{menu ? '✕ Close menu' : '☰ Menu'}</button>
          <button className="btn alt" type="button" onClick={() => { if (leaveOk()) onLogout() }}>Sign out</button>
        </div>
      </div>
      <div className="admbody">
        <div id="admNav" className={'admtiles' + (menu ? ' open' : '')} role="navigation" aria-label="Admin menu">
          {TILES.map(([v, icon, label]) => <button key={v} className={'admtile' + (view === v ? ' on' : '')} aria-current={view === v ? 'page' : undefined} type="button" onClick={() => go(v)}><span>{icon}</span>{label}</button>)}
        </div>
        <section className="admview" key={nav.key}>
          {seedMsg && <p className="small">{seedMsg}</p>}
          {view === 'overview' && <Overview openOrders={(filters) => go('orders', { filters })} editProduct={(id) => go('products', { edit: id })} />}
          {view === 'orders' && <Orders initial={nav.filters} onPrint={printOne} />}
          {view === 'print' && <PrintOrders />}
          {view === 'policies' && <Policies />}
          {view === 'products' && <Products initialEdit={nav.edit} newOnSave={nav.save} unsaved={unsaved} />}
          {view === 'settings' && <Settings />}
          {view === 'plans' && <Plans />}
          {view === 'saveitems' && <SaveItems addProduct={() => go('products', { edit: 'new', save: true })} />}
        </section>
      </div>
    </div>
  )
}

function Admin() {
  const { loadStorefront } = useShop()
  const [state, setState] = useState('checking') // checking | out | in
  const [msg, setMsg] = useState('')
  const [seedMsg, setSeedMsg] = useState('')
  const attempt = useRef(false)

  const check = useCallback(async () => {
    const s = await cloud.auth.getSession(), session = s.data && s.data.session
    if (!session) { setState('out'); return }
    const r = await cloud.rpc('is_shop_admin')
    if (r.error || r.data !== true) {
      setState('out')
      if (attempt.current) { attempt.current = false; await cloud.auth.signOut(); setMsg('This login is not on the shop admin list. Ask the project owner to check admin access.') }
      return
    }
    attempt.current = false
    setMsg('Signed in as ' + session.user.email)
    setState('in')
    await seedProductsIfEmpty(setSeedMsg)
    await loadStorefront()
  }, [loadStorefront])

  useEffect(() => {
    check()
    const { data } = cloud.auth.onAuthStateChange(() => { setTimeout(check, 0) })
    return () => data.subscription.unsubscribe()
  }, [check])

  const login = async (email, password) => {
    setMsg(''); attempt.current = true
    const r = await cloud.auth.signInWithPassword({ email, password })
    if (r.error) {
      attempt.current = false
      return /invalid login/i.test(r.error.message) ? 'Wrong email or password.' : 'Sign-in failed: ' + r.error.message
    }
    await check()
    return ''
  }
  const logout = async () => { await cloud.auth.signOut(); location.reload() }

  if (state === 'checking') return <p className="small signin-wait" role="status">Loading…</p>
  if (state === 'out') return <SignIn notice={msg} onLogin={login} />
  return (
    <>
      <StatusBar />
      <div id="adminLogin">
        <a className="btn alt" href="./">← Back to shop</a>
        <span className="small" role="status">{msg}</span>
      </div>
      <Dashboard onLogout={logout} seedMsg={seedMsg} />
    </>
  )
}

export default function AdminApp() {
  return <ShopProvider><PrintProvider><Admin /></PrintProvider></ShopProvider>
}
