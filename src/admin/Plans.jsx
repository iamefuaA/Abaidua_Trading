import { useCallback, useEffect, useState } from 'react'
import { cloud } from '../lib/supabase'
import { money } from '../lib/shop'
import { verifyPayment } from '../lib/services'
import { allocate, fmtDate, paidOf, planState } from '../lib/plankit'
import { orderNo, usePrint } from './print'

function info(o, pays) {
  const ps = pays.filter((p) => p.order_id === o.id), paid = paidOf(ps), total = Number(o.total)
  return {
    ps, paid, total, bal: Math.max(0, Math.round((total - paid) * 100) / 100), over: Math.max(0, Math.round((paid - total) * 100) / 100),
    state: planState(o, paid), al: allocate(o.items, Math.min(paid, total)),
    done: o.order_status === 'completed' || o.order_status === 'delivered', cancelled: o.order_status === 'cancelled',
  }
}
function label(i, o) {
  if (i.cancelled) return 'Cancelled'
  if (i.done) return 'Fulfilled'
  if (i.state === 'paid') return 'Fully paid · ready to send'
  if (i.state === 'closed') return 'Closed · ready to send what is covered'
  return 'Open · pay by ' + fmtDate(o.payment_deadline)
}
const dateOr = (d) => (d ? fmtDate(d) : '-')

function FulfilmentSheet({ o, i }) {
  return (
    <>
      <h1>Abaidua Trading Enterprise · Fulfilment sheet {orderNo(o)}</h1>
      <p className="pmeta">Printed {new Date().toLocaleString()} · {label(i, o)}</p>
      <div className="po">
        <div className="ph"><span>{o.customer_name || ''}</span><span>Delivery date: {dateOr(o.delivery_date)}</span></div>
        <div>{o.customer_phone || ''}{o.customer_email ? ' · ' + o.customer_email : ''}</div>
        <div>{o.delivery_method || ''}{o.delivery_address ? ' — ' + o.delivery_address : ''}</div>
        <div>Payment deadline: {dateOr(o.payment_deadline)}</div>
        <table><tbody>
          <tr><th>Item</th><th className="r">Ordered</th><th className="r">To send</th><th className="r">Each</th><th className="r">Value to send</th></tr>
          {i.al.rows.map((r, k) => <tr key={k}><td>{r.name}{r.colour ? ' · ' + r.colour : ''}</td><td className="r">{r.quantity}</td><td className="r"><b>{r.covered}</b></td><td className="r">{money(r.unit_price)}</td><td className="r">{money(r.unit_price * r.covered)}</td></tr>)}
        </tbody></table>
        <div className="pf"><span>Total {money(i.total)} · Paid {money(i.paid)}</span><span>Balance {money(i.bal)}</span></div>
        {i.al.leftover > 0 && i.bal > 0 && <div>Not enough for another whole item: {money(i.al.leftover)}</div>}
        {i.over > 0 && <div>Overpaid by {money(i.over)} (refund due)</div>}
      </div>
    </>
  )
}

export default function Plans() {
  const print = usePrint()
  const [rows, setRows] = useState(null)
  const [pays, setPays] = useState([])
  const [err, setErr] = useState('')
  const [filter, setFilter] = useState('open')
  const [qtext, setQtext] = useState('')
  const [msg, setMsg] = useState('')

  const load = useCallback(async () => {
    const o = await cloud.from('orders').select('*').not('payment_deadline', 'is', null).order('created_at', { ascending: false }).limit(300)
    if (o.error) { setErr('Could not load plans: ' + o.error.message + '. Have you run the Save-to-buy SQL in Supabase?'); return }
    const p = await cloud.from('payments').select('*').order('created_at', { ascending: true }).limit(3000)
    setErr(''); setRows((o.data || []).filter((x) => x.payment_deadline && (x.payment_status !== 'pending' || (p.data || []).some((y) => y.order_id === x.id && y.status === 'success')))); setPays(p.error ? [] : p.data || [])
    return p.error ? [] : p.data || []
  }, [])
  useEffect(() => { load() }, [load])

  const checkPending = async () => {
    const cut = Date.now() - 7 * 86400000
    const pend = pays.filter((p) => p.status === 'pending' && new Date(p.created_at).getTime() > cut).slice(0, 25)
    if (!pend.length) { setMsg('No pending payments to check.'); return }
    setMsg('Checking ' + pend.length + ' payment' + (pend.length === 1 ? '' : 's') + ' with Paystack…')
    let ok = 0
    for (const p of pend) { try { const r = await verifyPayment(p.id); if (r.data && r.data.success) ok++ } catch (e) { /* ignore */ } }
    await load()
    setMsg('Checked ' + pend.length + '. Newly confirmed: ' + ok + '.')
  }

  const keep = (o) => {
    const i = info(o, pays)
    if (qtext) { const hay = (String(o.customer_name || '') + ' ' + String(o.customer_phone || '') + ' ' + String(o.customer_email || '') + ' AT-' + String(o.order_number || '')).toLowerCase(); if (!hay.includes(qtext)) return false }
    if (filter === 'open') return i.state === 'open' && !i.cancelled
    if (filter === 'ready') return (i.state === 'paid' || i.state === 'closed') && !i.done && !i.cancelled
    if (filter === 'done') return i.done
    return true
  }

  const list = rows ? rows.filter(keep) : []
  return (
    <>
      <div className="adminrow">
        <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter plans">
          <option value="open">Open (payments still due)</option><option value="ready">Ready to send</option><option value="done">Fulfilled</option><option value="all">All plans</option>
        </select>
        <input type="search" placeholder="Search name, phone or AT-number" style={{ flex: 1, minWidth: 150 }} value={qtext} onChange={(e) => setQtext(e.target.value.trim().toLowerCase())} />
      </div>
      <div className="adminrow">
        <button className="btn alt" type="button" onClick={checkPending}>Check pending payments</button>
        <button className="btn alt" type="button" onClick={load}>Refresh</button>
        <span className="small" role="status">{msg}</span>
      </div>
      <p className="small">Only payments confirmed by Paystack count. “Covered” is what the customer has paid for, filled in the order they listed the items. Mark an order Completed in Orders once it is sent.</p>
      <div>
        {err ? <p className="warn">{err}</p> : rows === null ? <p className="small">Loading…</p> : !list.length ? <p className="small">No plans match.</p> : list.map((o) => {
          const i = info(o, pays), pct = i.total > 0 ? Math.min(100, Math.round((i.paid / i.total) * 100)) : 0
          return (
            <div className="plancard" key={o.id}>
              <div><b>{o.order_number ? 'AT-' + o.order_number + ' · ' : ''}{o.customer_name || ''}</b><span className="pbadge">{label(i, o)}</span></div>
              <div className="small">{o.customer_phone || ''}{o.customer_email ? ' · ' + o.customer_email : ''}</div>
              <div className="small">Delivery date: {dateOr(o.delivery_date)} · Payment deadline: {dateOr(o.payment_deadline)}</div>
              <div className="small">{o.delivery_method || ''}{o.delivery_address ? ' — ' + o.delivery_address : ''}</div>
              <table style={{ width: '100%', marginTop: 8 }}><tbody>
                <tr><th style={{ textAlign: 'left' }}>Item</th><th style={{ textAlign: 'right' }}>Ordered</th><th style={{ textAlign: 'right' }}>Covered</th><th style={{ textAlign: 'right' }}>Each</th></tr>
                {i.al.rows.map((r, k) => <tr key={k}><td>{r.name}{r.colour ? ' · ' + r.colour : ''}</td><td style={{ textAlign: 'right' }}>{r.quantity}</td><td style={{ textAlign: 'right' }}><b>{r.covered}</b></td><td style={{ textAlign: 'right' }}>{money(r.unit_price)}</td></tr>)}
              </tbody></table>
              <div className="bar"><i style={{ width: pct + '%' }} /></div>
              <div className="stat"><span>Total</span><b>{money(i.total)}</b></div>
              <div className="stat"><span>Paid (confirmed)</span><b>{money(i.paid)}</b></div>
              <div className="stat"><span>Balance</span><b>{money(i.bal)}</b></div>
              {i.over > 0 && <div className="warn">Overpaid by {money(i.over)} (refund due)</div>}
              {i.state !== 'open' && i.al.leftover > 0 && i.bal > 0 && <div className="small">Not enough for another whole item: {money(i.al.leftover)} (decide: refund or credit)</div>}
              <details style={{ marginTop: 8 }}><summary className="small">Payment history</summary>
                <ul>{i.ps.length ? i.ps.map((p) => <li key={p.id}>{new Date(p.created_at).toLocaleString()} · {money(p.amount)} · {p.status === 'success' ? 'Confirmed by Paystack' : p.status === 'failed' ? 'Failed (not counted)' : 'Pending (not counted)'} <span className="small">ref {String(p.id).slice(0, 8)}</span></li>) : <li>No payments yet</li>}</ul>
              </details>
              <div className="adminrow"><button className="btn" type="button" onClick={() => print(<FulfilmentSheet o={o} i={i} />)}>🖨 Print fulfilment sheet</button></div>
            </div>
          )
        })}
      </div>
    </>
  )
}
