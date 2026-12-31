import { useEffect, useMemo, useState } from 'react'
import { useShop } from '../ShopContext'
import { EMAIL_RE, money, visible } from '../lib/shop'
import { startPaystack } from '../lib/services'
import { deadlineFor, earliestDelivery, fmtDate, rules } from '../lib/plankit'
import ItemPicker from './ItemPicker'
import DeliveryFields, { checkDelivery, useDelivery } from './DeliveryFields'

let nextKey = 1
const newRow = (id) => ({ key: nextKey++, id: id || '', q: '', col: '' })

export default function PlanSection() {
  const { products, ready, P_, settings, closed, user, requireSignIn, refreshUser } = useShop()
  // Only the items the admin put on Save-to-buy (all of them if that has never been set up).
  const V = useMemo(() => (ready ? visible(products).filter((p) => p.save !== false && p.r > 0) : []), [products, ready])
  const [rows, setRows] = useState(() => [newRow()])
  const [date, setDate] = useState('')
  const [dep, setDep] = useState('')
  const [n, setN] = useState('')
  const [ph, setPh] = useState('')
  const [em, setEm] = useState('')
  const [warn, setWarn] = useState('')
  const [busy, setBusy] = useState(false)
  const dlv = useDelivery()

  useEffect(() => {
    if (!user) return
    const md = user.user_metadata || {}
    setN((v) => v || md.full_name || ''); setPh((v) => v || md.phone || ''); setEm((v) => v || user.email || '')
  }, [user])

  // A row has no product until one is picked, or if the picked one is no longer on sale.
  const fixed = rows.map((r) => {
    const p = V.find((x) => r.id && String(x.id) === String(r.id))
    const cols = (p && p.cols) || []
    return { ...r, p, col: cols.includes(r.col) ? r.col : cols[0] || '' }
  })
  const update = (key, patch) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  const remove = (key) => setRows((rs) => (rs.length > 1 ? rs.filter((r) => r.key !== key) : [newRow()]))

  const R = rules(settings)
  const ls = fixed.map((r) => ({ p: r.p, q: Math.max(0, parseInt(r.q, 10) || 0), col: r.col })).filter((l) => l.p && l.q > 0)
  const tp = ls.reduce((a, l) => a + Math.round(Number(l.p.r) * 100) * l.q, 0)
  const minp = Math.min(tp, Math.ceil((tp * R.dep) / 100))
  // The typed deposit belongs to one set of items, so clear it when the total changes.
  useEffect(() => { setDep(''); setWarn('') }, [tp])
  const earliest = earliestDelivery(R.days)
  const depC = Math.round(parseFloat(dep) * 100)
  const days = R.days + ' working day' + (R.days === 1 ? '' : 's')

  let dateNote = <p className="small">Your payment deadline is {days} before the delivery date you choose.</p>
  if (date) dateNote = date < earliest
    ? <p className="warn">Please choose a later date. The earliest is {fmtDate(earliest)}.</p>
    : <p className="small">Payment deadline: {fmtDate(deadlineFor(date, R.days))} ({days} before delivery). You can pay your balance in instalments until then.</p>

  const pay = async () => {
    setWarn('')
    if (closed) { setWarn('We are temporarily closed and cannot accept orders right now.'); return }
    if (!(await refreshUser())) { requireSignIn('#save'); return }
    const used = fixed.filter((r) => r.p || r.q)
    if (!used.length) { setWarn('Please select an item.'); return }
    if (used.some((r) => !r.p)) { setWarn('Please select an item for each quantity you entered.'); return }
    const noQty = used.find((r) => !(parseInt(r.q, 10) > 0))
    if (noQty) { setWarn('Please select a quantity for ' + noQty.p.n + '.'); return }
    const per = {}
    ls.forEach((l) => { per[l.p.id] = (per[l.p.id] || 0) + l.q })
    for (const k in per) { const pp = P_(k); if (pp && pp.stock != null && per[k] > pp.stock) { setWarn('Only ' + pp.stock + ' left of ' + pp.n + '.'); return } }
    if (!date) { setWarn('Choose the date you want your order delivered.'); return }
    if (date < earliest) { setWarn('Please choose a later delivery date. The earliest is ' + fmtDate(earliest) + '.'); return }
    if (!(depC > 0)) { setWarn('Enter your initial deposit.'); return }
    if (depC < minp) { setWarn('The minimum initial deposit is ' + money(minp / 100) + '.'); return }
    if (depC > tp) { setWarn('Your deposit cannot be more than the total, ' + money(tp / 100) + '.'); return }
    if (!n.trim() || !ph.trim()) { setWarn('Please enter your name and phone number.'); return }
    if (!EMAIL_RE.test(em.trim())) { setWarn('Please enter a valid email address so Paystack can send your receipt.'); return }
    const d = checkDelivery(dlv.d); dlv.setErr(d.e || ''); if (d.e) return
    const D = dlv.d
    const address = D.m === 'Delivery' ? [D.a.trim(), D.t.trim(), D.l.trim(), 'Delivery phone: ' + D.p.trim()].filter(Boolean).join(', ') : settings.pickup || 'Pickup'
    setBusy(true)
    try {
      await startPaystack({ purpose: 'save', customer_name: n.trim(), customer_phone: ph.trim(), customer_email: em.trim(), delivery_method: D.m, delivery_address: address, delivery_date: date, pay_amount: depC / 100, items: ls.map((l) => ({ id: String(l.p.id), quantity: l.q, colour: l.col })) })
    } catch (e) {
      alert('Payment could not start: ' + (e.message || e) + '\n\nPlease try again, or contact us.')
      setBusy(false)
    }
  }

  return (
    <section id="plan"><div className="wrap">
      <h2>Save-to-buy</h2>
      <p className="sub">Choose your items and the date you want them delivered. Pay a deposit now, then pay the rest in instalments before your payment deadline. Everything is tracked in My account.</p>
      <div className="cart cols" id="sp_box">
        <div className="col">
        {!user && <div className="small" style={{ marginBottom: 8 }}>You need to be signed in to start a plan. <button className="btn alt" type="button" onClick={() => requireSignIn('#save')}>Sign in</button></div>}
        {ready && !V.length && <p className="small">There are no Save-to-buy items at the moment. Please check back soon, or contact us and ask.</p>}
        <div id="sp_items">
          {fixed.map((r) => (
            <div className="sprow" key={r.key}>
              <label className="small">Item</label>
              <ItemPicker items={V} value={r.p ? String(r.p.id) : ''} onChange={(id) => update(r.key, { id, col: '' })} label="Item" blockSoldOut
                disabled={!V.length} placeholder={!ready ? 'Loading items…' : V.length ? 'Please select an item' : 'No items available'} />
              {r.p && <div className="small pickinfo"><b>{money(r.p.r)}</b> each{r.p.saveNote ? ' · ' + r.p.saveNote : ''}</div>}
              {r.p && (r.p.cols || []).length > 0 && (
                <>
                  <label className="small" style={{ marginTop: 6 }}>Colour</label>
                  <select className="selectfield" value={r.col} onChange={(e) => update(r.key, { col: e.target.value })}>
                    {r.p.cols.map((x) => <option key={x}>{x}</option>)}
                  </select>
                </>
              )}
              <label className="small" style={{ marginTop: 6 }}>Quantity</label>
              <input className="nm" type="number" min="1" inputMode="numeric" placeholder="Please select quantity" aria-label="Quantity" value={r.q} onChange={(e) => update(r.key, { q: e.target.value })} />
              <button className="btn alt" type="button" style={{ marginTop: 6 }} onClick={() => remove(r.key)}>Remove item</button>
            </div>
          ))}
        </div>
        <button className="btn alt" type="button" onClick={() => setRows((rs) => [...rs, newRow()])}>+ Add another item</button>
        <label className="small" style={{ marginTop: 10 }}>Date you want your order delivered</label>
        <input className="nm" type="date" min={earliest} value={date} onChange={(e) => setDate(e.target.value)} />
        {dateNote}
        <div className="tot"><span>Total order amount</span><span>{money(tp / 100)}</span></div>
        <div className="tot"><span>Minimum initial deposit</span><span>{money(minp / 100)}</span></div>
        </div>
        <div className="col">
        <label className="small">Your initial deposit (GH₵)</label>
        <input className="nm" type="number" min="0" step="0.01" inputMode="decimal" placeholder="Enter at least the minimum" value={dep} onChange={(e) => setDep(e.target.value)} />
        {tp > 0 && <p><button className="lnk" type="button" onClick={() => setDep((minp / 100).toFixed(2))}>Use minimum</button> · <button className="lnk" type="button" onClick={() => setDep((tp / 100).toFixed(2))}>Pay in full</button></p>}
        <p className="small">{depC > 0 && tp > 0 && depC <= tp ? 'After this deposit you will still owe ' + money((tp - depC) / 100) + '.' : ''}</p>
        <label className="small">Your name</label><input className="nm" autoComplete="name" value={n} onChange={(e) => setN(e.target.value)} />
        <label className="small">Phone / WhatsApp number</label><input className="nm" type="tel" autoComplete="tel" value={ph} onChange={(e) => setPh(e.target.value)} />
        <label className="small">Email (for your Paystack receipt)</label><input className="nm" type="email" autoComplete="email" value={em} onChange={(e) => setEm(e.target.value)} />
        <DeliveryFields dlv={dlv} settings={settings} />
        <p className="warn">{warn}</p>
        <button className="btn" type="button" disabled={busy} onClick={pay}>{busy ? 'Preparing payment…' : 'Pay deposit with Paystack'}</button>
        <p className="small">Only payments confirmed by Paystack count towards your balance. When your payment deadline passes, the order closes and we send the items covered by what you have paid.</p>
        </div>
      </div>
    </div></section>
  )
}
