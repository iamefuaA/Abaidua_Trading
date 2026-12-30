import { useCallback, useEffect, useState } from 'react'
import { useShop } from '../ShopContext'
import { cloud, authLink } from '../lib/supabase'
import { EMAIL_RE, PAY_LABEL, money } from '../lib/shop'
import { startPaystack, verifyPayment } from '../lib/services'
import { allocate, fmtDate, paidOf, planState, rules, statusLabel } from '../lib/plankit'
import OrderTracking from './OrderTracking'
import PasswordInput from './PasswordInput'

const LAB = {
  signin: ['Sign in', 'See your past orders and check out faster.', 'Sign in', 'Create an account', 'Forgot password?'],
  signup: ['Create account', 'Save your orders so you can look them up any time.', 'Create account', 'I already have an account', ''],
  forgot: ['Reset password', 'We will email you a link to choose a new password.', 'Send reset link', 'Back to sign in', ''],
  reset: ['Choose a new password', 'Enter your new password below.', 'Save new password', '', ''],
}
function friendly(e) {
  const m = (e && e.message) || 'Something went wrong.'
  if (/invalid login/i.test(m)) return 'Wrong email or password.'
  if (/not confirmed/i.test(m)) return 'Please confirm your email first. Check your inbox, or resend the confirmation email below.'
  if (/security purposes|after \d+ seconds/i.test(m)) return 'Please wait a minute before asking for another email.'
  if (/rate limit|not authorized|sending/i.test(m)) return 'We could not send the email right now. Please try again later, or order as a guest.'
  if (/already registered/i.test(m)) return 'An account with this email already exists. Please sign in.'
  return m
}
const isPlan = (o) => !!o.payment_deadline

function OrderCard({ o, evs }) {
  const { products } = useShop()
  const find = (i) => (products || []).find((p) => String(p.id) === String(i.product_id ?? i.id) || p.n === i.name)
  return (
    <article className="acard">
      <div className="arow">
        <div><b>{o.order_number ? 'Order AT-' + o.order_number : 'Order'}</b><div className="small">{new Date(o.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</div></div>
        <span className="abadge">{statusLabel(o)}</span>
      </div>
      {(o.items || []).map((i, k) => {
        const p = find(i)
        return (
          <div className="aitem" key={k}>
            {p && p.img ? <img src={p.img} alt="" /> : <span className="aph">{(p && p.e) || '🎁'}</span>}
            <div><div>{i.name || (p && p.n) || 'Item'}</div><div className="small">Qty {Number(i.quantity || 0)}{i.colour ? ' · ' + i.colour : ''}</div></div>
            <b>{i.line_total != null ? money(i.line_total) : ''}</b>
          </div>
        )
      })}
      <div className="arow atotal"><span className="small">{PAY_LABEL[o.payment_status] || o.payment_status || ''}</span><b>Total {money(o.total)}</b></div>
      <details><summary className="small">Track order</summary><OrderTracking o={o} evs={evs} /></details>
    </article>
  )
}

function PlanCard({ o, ps, evs, settings, onMsg }) {
  const paid = paidOf(ps), total = Number(o.total), bal = Math.max(0, Math.round((total - paid) * 100) / 100)
  const st = planState(o, paid), al = allocate(o.items, Math.min(paid, total)), R = rules(settings)
  const pct = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0
  const minInst = Math.min(R.inst, bal)
  const [amt, setAmt] = useState(minInst.toFixed(2))
  const [busy, setBusy] = useState(false)
  const pay = async () => {
    const a = parseFloat(amt)
    if (!(a > 0)) { onMsg('Enter the amount you want to pay.'); return }
    if (a + 0.0001 < minInst) { onMsg('The minimum payment is ' + money(minInst) + '.'); return }
    if (a > bal + 0.0001) { onMsg('You only owe ' + money(bal) + '.'); return }
    onMsg('')
    setBusy(true)
    try { await startPaystack({ purpose: 'installment', order_id: o.id, pay_amount: a }) } catch (e) { alert('Payment could not start: ' + (e.message || e)); setBusy(false) }
  }
  return (
    <div className="plancard">
      <b>{o.order_number ? 'AT-' + o.order_number + ' · ' : ''}Save-to-buy</b><span className="pbadge">{st === 'paid' ? 'Fully paid' : st === 'closed' ? 'Closed' : 'Open'}</span>
      <div className="small">Delivery date: {o.delivery_date ? fmtDate(o.delivery_date) : '-'} · Payment deadline: {o.payment_deadline ? fmtDate(o.payment_deadline) : '-'}</div>
      <OrderTracking o={o} evs={evs} />
      <div className="bar"><i style={{ width: pct + '%' }} /></div>
      <div className="stat"><span>Total</span><b>{money(total)}</b></div>
      <div className="stat"><span>Paid so far</span><b>{money(paid)}</b></div>
      <div className="stat"><span>Balance to pay</span><b>{money(bal)}</b></div>
      <div className="small" style={{ marginTop: 6 }}><b>{st === 'paid' ? 'Everything is paid for' : st === 'closed' ? 'Final: items covered by your payments' : 'Covered by your payments so far'}</b></div>
      <ul>{al.rows.map((r, k) => <li key={k}>{r.name}{r.colour ? ' · ' + r.colour : ''}: <b>{r.covered}</b> of {r.quantity} paid for</li>)}</ul>
      {st === 'closed' && al.leftover > 0 && bal > 0 && <div className="small">{money(al.leftover)} was not enough for another whole item. We will contact you about it.</div>}
      {st === 'open' && bal > 0 && (
        <>
          <div className="payrow">
            <input className="nm" type="number" min={minInst} max={bal} step="0.01" inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} aria-label="Amount to pay" />
            <button className="btn" type="button" disabled={busy} onClick={pay}>{busy ? 'Preparing payment…' : 'Pay with Paystack'}</button>
          </div>
          <div className="small">Minimum {money(minInst)}{bal > minInst ? ', up to ' + money(bal) : ''}. Pay by {fmtDate(o.payment_deadline)}.</div>
        </>
      )}
      <details style={{ marginTop: 8 }}>
        <summary className="small">Payment history</summary>
        <ul>
          {ps.length ? ps.map((p) => <li key={p.id}>{new Date(p.created_at).toLocaleDateString()} · {money(p.amount)} · {p.status === 'success' ? 'Confirmed' : p.status === 'failed' ? 'Not completed (not counted)' : 'Waiting for Paystack confirmation (not counted yet)'}</li>) : <li>No payments yet</li>}
        </ul>
      </details>
    </div>
  )
}

function MyOrders({ user, settings, onMsg }) {
  const [state, setState] = useState({ loading: true })
  const load = useCallback(async (again = true) => {
    const r = await cloud.from('orders').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(50)
    if (r.error) { setState({ error: 'We could not load your orders right now. Please try again later.' }); return }
    const data = r.data || []
    if (!data.length) { setState({ error: 'No orders yet. Orders you place while signed in will appear here.' }); return }
    const ids = data.filter(isPlan).map((o) => o.id)
    let pays = []
    if (ids.length) { const pr = await cloud.from('payments').select('*').in('order_id', ids).order('created_at', { ascending: true }); pays = pr.data || [] }
    let evs = []
    try { const er = await cloud.from('order_events').select('*').in('order_id', data.map((o) => o.id)).order('created_at', { ascending: true }); evs = er.error ? [] : er.data || [] } catch (e) { /* ignore */ }
    setState({ data, pays, evs })
    // Ask Paystack about recent pending payments, then reload if any were confirmed.
    if (again) {
      const cut = Date.now() - 3 * 86400000
      const pend = pays.filter((p) => p.status === 'pending' && new Date(p.created_at).getTime() > cut).slice(0, 5)
      let changed = false
      for (const p of pend) { try { const v = await verifyPayment(p.id); if (v.data && v.data.success) changed = true } catch (e) { /* ignore */ } }
      if (changed) load(false)
    }
  }, [user.id])
  useEffect(() => { load() }, [load])
  if (state.loading) return <div>Loading your orders…</div>
  if (state.error) return <div>{state.error}</div>
  // Unpaid checkouts are not orders yet, so leave them out.
  const real = state.data.filter((o) => o.payment_status !== 'pending' || o.manual_order || state.pays.some((p) => p.order_id === o.id && p.status === 'success'))
  if (!real.length) return <div>No orders yet. Paid orders will appear here.</div>
  return real.map((o) => {
    const evs = state.evs.filter((x) => x.order_id === o.id)
    return isPlan(o)
      ? <PlanCard key={o.id} o={o} ps={state.pays.filter((p) => p.order_id === o.id)} evs={evs} settings={settings} onMsg={onMsg} />
      : <OrderCard key={o.id} o={o} evs={evs} />
  })
}

const CSS = `
.apage{position:fixed;inset:0;z-index:1000;overflow-y:auto;background:var(--bg);padding:env(safe-area-inset-top,0px) 16px 40px}
.awrap{max-width:640px;margin:0 auto}
.arow{display:flex;justify-content:space-between;align-items:center;gap:12px}
.atabs{display:flex;gap:8px;margin:16px 0}
.atabs button{flex:1;padding:11px;border-radius:30px;border:1px solid var(--line);background:var(--surface);color:var(--text);font-weight:600}
.atabs button[aria-pressed="true"]{background:var(--accent);border-color:var(--accent);color:var(--accent-text)}
.acard,.apage .plancard{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:16px;margin-bottom:14px}
.abadge{background:var(--soft);border-radius:20px;padding:4px 12px;font-size:13px;font-weight:600}
.aitem{display:grid;grid-template-columns:56px 1fr auto;gap:12px;align-items:center;margin-top:12px}
.aitem img,.aph{width:56px;height:56px;border-radius:10px;object-fit:cover;background:var(--soft);display:grid;place-items:center;font-size:24px}
.atotal{border-top:1px solid var(--line);margin:12px 0 8px;padding-top:10px}
.apage input{width:100%;margin:4px 0 12px}
`

function AccountPage({ user, settings, onMsg, note, ok, onClose, onSignOut, refreshUser }) {
  const m = user.user_metadata || {}
  const [tab, setTab] = useState('orders')
  const [name, setName] = useState(m.full_name || '')
  const [phone, setPhone] = useState(m.phone || '')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [busy, setBusy] = useState(false)
  const save = async (change, done) => {
    setBusy(true)
    const r = await cloud.auth.updateUser(change)
    setBusy(false)
    if (r.error) { onMsg(friendly(r.error)); return }
    await refreshUser(); setPw(''); setPw2(''); onMsg(done, true)
  }
  const changePw = () => {
    if (pw.length < 8) { onMsg('Password must be at least 8 characters.'); return }
    if (pw !== pw2) { onMsg('The two passwords do not match.'); return }
    save({ password: pw }, 'Password updated.')
  }
  const status = <p role="status" style={{ color: ok ? 'var(--ok)' : '#c2410c' }}>{note}</p>
  return (
    <div id="acct" className="apage" role="dialog" aria-modal="true" aria-label="My account">
      <style>{CSS}</style>
      <div className="awrap">
        <div className="arow" style={{ paddingTop: 14 }}><button className="lnk" type="button" onClick={onClose}>← Back to shop</button><button className="lnk" type="button" onClick={onSignOut}>Sign out</button></div>
        <h1 style={{ margin: '12px 0 0' }}>Hi {(m.full_name || '').split(' ')[0] || 'there'}</h1>
        <div className="small">{user.email}</div>
        <div className="atabs">
          <button type="button" aria-pressed={tab === 'orders'} onClick={() => { setTab('orders'); onMsg('') }}>My orders</button>
          <button type="button" aria-pressed={tab === 'profile'} onClick={() => { setTab('profile'); onMsg('') }}>Profile</button>
        </div>
        {status}
        {tab === 'orders' ? <MyOrders user={user} settings={settings} onMsg={onMsg} /> : (
          <>
            <div className="acard">
              <b>My details</b>
              <label className="small">Name<input value={name} autoComplete="name" onChange={(e) => setName(e.target.value)} /></label>
              <label className="small">Phone<input type="tel" value={phone} autoComplete="tel" onChange={(e) => setPhone(e.target.value)} /></label>
              <button className="btn wide" type="button" disabled={busy} onClick={() => save({ data: { full_name: name.trim(), phone: phone.trim() } }, 'Details saved.')}>Save details</button>
            </div>
            <div className="acard">
              <b>Change password</b>
              <PasswordInput value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password" autoComplete="new-password" />
              <PasswordInput value={pw2} onChange={(e) => setPw2(e.target.value)} placeholder="Type it again" autoComplete="new-password" />
              <button className="btn wide" type="button" disabled={busy} onClick={changePw}>Update password</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default function AccountModal() {
  const { acct, setAcct, closeAcct, user, refreshUser, afterSignIn, settings, cart, goSection } = useShop()
  const [f, setF] = useState({ n: '', p: '', e: '', w: '' })
  const [busy, setBusy] = useState(false)
  const mode = acct.mode
  const msg = (t, ok) => setAcct((a) => ({ ...a, msg: t || '', ok: !!ok }))
  const setMode = (m) => setAcct((a) => ({ ...a, mode: m, msg: '', ok: false }))
  useEffect(() => { if (acct.open && mode === 'orders' && !user) setMode('signin') }, [acct.open, mode, user]) // eslint-disable-line react-hooks/exhaustive-deps
  const [again, setAgain] = useState('')
  // Only offer a new confirmation email when someone actually needs one.
  const [needConfirm, setNeedConfirm] = useState(authLink.failed)
  // Never keep a typed password after closing, signing in or out, or switching screens.
  useEffect(() => { setF((v) => ({ ...v, w: '' })); setAgain('') }, [acct.open, mode, user?.id])
  if (!acct.open) return null

  const L = LAB[mode] || LAB.signin
  const showOrders = mode === 'orders' && user
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const resend = async () => {
    const em = f.e.trim()
    if (!EMAIL_RE.test(em)) { msg('Enter your email address above first.'); return }
    setBusy(true)
    const r = await cloud.auth.resend({ type: 'signup', email: em, options: { emailRedirectTo: location.origin + location.pathname } })
    setBusy(false)
    if (r.error) msg(friendly(r.error))
    else msg('If that account still needs confirming, a new email is on its way.', true)
  }

  const go = async () => {
    const em = f.e.trim(), pw = f.w
    msg('')
    try {
      if (mode === 'signin') {
        if (!em || !pw) { msg('Enter your email and password.'); return }
        setBusy(true)
        const r = await cloud.auth.signInWithPassword({ email: em, password: pw }); if (r.error) throw r.error
        setNeedConfirm(false)
        await refreshUser(); afterSignIn()
      } else if (mode === 'signup') {
        const nm = f.n.trim(), ph = f.p.trim()
        if (!nm || !ph || !EMAIL_RE.test(em)) { msg('Please enter your name, phone number and a valid email.'); return }
        if (pw.length < 8) { msg('Password must be at least 8 characters.'); return }
        setBusy(true)
        const q = await cloud.auth.signUp({ email: em, password: pw, options: { data: { full_name: nm, phone: ph }, emailRedirectTo: location.origin + location.pathname } })
        if (q.error) throw q.error
        if (q.data.user && q.data.user.identities && !q.data.user.identities.length) { msg('An account with this email already exists. Please sign in.'); return }
        if (q.data.session) { await refreshUser(); afterSignIn() } else { setNeedConfirm(true); setAcct((a) => ({ ...a, mode: 'signin', msg: 'Account created. Check your email to confirm it, then sign in.', ok: true })) }
      } else if (mode === 'forgot') {
        if (!em) { msg('Enter your email address.'); return }
        setBusy(true)
        const r = await cloud.auth.resetPasswordForEmail(em, { redirectTo: location.origin + location.pathname }); if (r.error) throw r.error
        setAcct((a) => ({ ...a, mode: 'signin', msg: 'If that email has an account, a reset link is on its way.', ok: true }))
      } else if (mode === 'reset') {
        if (pw.length < 8) { msg('Password must be at least 8 characters.'); return }
        if (pw !== again) { msg('The two passwords do not match.'); return }
        setBusy(true)
        const u = await cloud.auth.updateUser({ password: pw }); if (u.error) throw u.error
        await refreshUser()
        if (cart.length) {
          // Items are waiting: go straight back to the cart to finish the order.
          setAcct((a) => ({ ...a, open: false, mode: 'orders', msg: '' }))
          setTimeout(() => goSection('#cart'), 50)
          alert('Password updated. Your cart is ready so you can finish your order.')
        } else setAcct((a) => ({ ...a, mode: 'orders', msg: 'Password updated.', ok: true }))
      }
    } catch (e) {
      if (/not confirmed/i.test((e && e.message) || '')) setNeedConfirm(true)
      msg(friendly(e))
    } finally { setBusy(false) }
  }
  const signOut = async () => { await cloud.auth.signOut(); await refreshUser(); setMode('signin') }
  const onKey = (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); go() } }

  if (showOrders) return <AccountPage user={user} settings={settings} onMsg={msg} note={acct.msg} ok={acct.ok} onClose={closeAcct} onSignOut={signOut} refreshUser={refreshUser} />

  return (
    <div id="acct" className="overlay" onClick={(e) => { if (e.target === e.currentTarget) closeAcct() }} onKeyDown={onKey}>
      <div className="box" role="dialog" aria-modal="true" aria-labelledby="cx_t">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 id="cx_t" style={{ margin: 0 }}>{L[0]}</h2>
          <button className="lnk" type="button" onClick={closeAcct}>Close</button>
        </div>
        <p className="small">{L[1]}</p>
          <div>
            {mode === 'signup' && <input placeholder="Your name" autoComplete="name" value={f.n} onChange={set('n')} />}
            {mode === 'signup' && <input type="tel" placeholder="Phone number" autoComplete="tel" value={f.p} onChange={set('p')} />}
            {mode !== 'reset' && <input type="email" placeholder="Email" autoComplete="email" value={f.e} onChange={set('e')} />}
            {mode !== 'forgot' && <PasswordInput key={mode} value={f.w} onChange={set('w')}
              placeholder={mode === 'reset' ? 'New password (at least 8 characters)' : mode === 'signup' ? 'Password (at least 8 characters)' : 'Password'}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} />}
            {mode === 'reset' && <PasswordInput value={again} onChange={(e) => setAgain(e.target.value)} placeholder="Type the new password again" autoComplete="new-password" />}
            {(f.w || again) && <button className="lnk" type="button" onClick={() => { setF({ ...f, w: '' }); setAgain('') }}>Clear password</button>}
            <button className="btn wide" type="button" disabled={busy} onClick={go}>{L[2]}</button>
            <div className="acctlinks">
              {L[3] && <button className="lnk" type="button" onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}>{L[3]}</button>}
              {L[4] && <button className="lnk" type="button" onClick={() => setMode('forgot')}>{L[4]}</button>}
              {mode === 'signin' && needConfirm && <button className="lnk" type="button" disabled={busy} onClick={resend}>Resend confirmation email</button>}
            </div>
          </div>
        <p className="warn" role="status" style={{ color: acct.ok ? 'var(--ok)' : '#c2410c' }}>{acct.msg}</p>
      </div>
    </div>
  )
}
