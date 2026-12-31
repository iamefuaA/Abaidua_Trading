import { useCallback, useEffect, useRef, useState } from 'react'
import { cloud } from '../lib/supabase'
import { money } from '../lib/shop'
import { statusLabel } from '../lib/plankit'
import { NO_FILTERS, applyFilters, loadActivePlans } from './orderQuery'

const PAGE = 50
const OPTS = [['new', 'New'], ['processing', 'Being prepared'], ['ready', 'Ready for delivery / pickup'], ['delivered', 'Delivered / collected'], ['completed', 'Completed (old status)'], ['cancelled', 'Cancelled'], ['save_to_buy', 'Save-to-buy (waiting)']]
const TONE = { paid: 'good', delivered: 'good', completed: 'good', failed: 'bad', cancelled: 'bad', new: 'wait', pending: 'wait' }
const PAID = { paid: 'Paid', failed: 'Payment failed' }
const LABEL = Object.fromEntries(OPTS)

function OrderRow({ o, reload, onPrint }) {
  const cur = o.order_status || 'new'
  const [st, setSt] = useState(cur)
  const [pay, setPay] = useState(o.payment_status || 'pending')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const update = async () => {
    if ((st === 'ready' || st === 'delivered' || st === 'cancelled') && !confirm('Change this order to "' + (LABEL[st] || st) + '"? The customer will see this update, and will get an email once emails are switched on.')) return
    setBusy(true)
    const u = await cloud.from('orders').update({ order_status: st }).eq('id', o.id)
    if (u.error) { alert('Could not update the order: ' + u.error.message); setBusy(false); return }
    const ses = await cloud.auth.getSession(), by = ses.data && ses.data.session ? ses.data.session.user.id : null
    const ev = await cloud.from('order_events').insert({ order_id: o.id, status: st, note: note.trim() || null, created_by: by })
    if (ev.error) alert('The status changed, but the tracking history could not be saved (' + ev.error.message + '). Have you run the order tracking SQL in Supabase?')
    setNote(''); setBusy(false)
    reload()
  }
  const setPayment = async (status) => {
    if (status === 'paid' && !confirm('Only mark this as paid after you have checked the payment in your payment provider. Continue?')) return
    const before = pay
    setPay(status)
    const r = await cloud.from('orders').update({ payment_status: status }).eq('id', o.id)
    if (r.error) { setPay(before); alert('Could not update payment status: ' + r.error.message); return }
    reload()
  }
  return (
    <div className="orderitem ordercard">
      <div className="ordhead"><div><b>{o.order_number ? 'AT-' + o.order_number + ' · ' : ''}{o.customer_name}</b><br />
      <span className="muted">{[o.customer_phone, new Date(o.created_at).toLocaleString(), o.delivery_method].filter(Boolean).join(' · ')}</span></div>
        <div className="tags"><span className={'tag ' + (TONE[cur] || '')}>{statusLabel(o)}</span><span className={'tag ' + (TONE[o.payment_status] || 'wait')}>{PAID[o.payment_status] || 'Unpaid'}</span></div></div>
      <ul>{(o.items || []).map((i, k) => <li key={k}>{i.name || 'Item'} × {Number(i.quantity || 0)}{i.colour ? ' · ' + i.colour : ''}</li>)}</ul>
      <b>{money(Number(o.total || 0))}</b> <button className="btn alt" type="button" onClick={() => onPrint(o.id)}>🖨 Print</button>
      <div className="adminrow">
        <label className="muted">Order status <select value={st} onChange={(e) => setSt(e.target.value)}>
          {OPTS.filter((x) => x[0] === cur || (x[0] !== 'completed' && x[0] !== 'save_to_buy')).map((x) => <option key={x[0]} value={x[0]}>{x[1]}</option>)}
        </select></label>
        <input type="text" placeholder="Note to customer (optional)" aria-label="Note to customer" style={{ flex: 1, minWidth: 160 }} value={note} onChange={(e) => setNote(e.target.value)} />
        <button className="btn" type="button" disabled={busy} onClick={update}>Update status</button>
      </div>
      <label className="muted">Payment <select value={pay} onChange={(e) => setPayment(e.target.value)}>
        <option value="pending">Pending</option><option value="paid">Paid (verified manually)</option><option value="failed">Failed</option>
      </select></label>
      <p className="muted">{o.delivery_address || ''}</p>
    </div>
  )
}

export default function Orders({ initial, onPrint }) {
  const [f, setF] = useState({ ...NO_FILTERS, ...initial })
  const [text, setText] = useState(f.search)
  const [rows, setRows] = useState(null)
  const [total, setTotal] = useState(0)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const latest = useRef(0)

  // Search shortly after typing stops, rather than on every key.
  useEffect(() => {
    const t = setTimeout(() => setF((x) => (x.search === text ? x : { ...x, search: text })), 350)
    return () => clearTimeout(t)
  }, [text])

  const load = useCallback(async (size = PAGE) => {
    const mine = ++latest.current
    setBusy(true)
    await loadActivePlans()
    const q = applyFilters(cloud.from('orders').select('*', { count: 'exact' }), f)
    const r = await q.order('created_at', { ascending: false }).order('id').range(0, size - 1)
    if (mine !== latest.current) return // a newer search has started
    setBusy(false)
    if (r.error) { setErr('Could not load orders: ' + r.error.message); return }
    setErr(''); setRows(r.data); setTotal(r.count || 0)
  }, [f])
  useEffect(() => { load() }, [load])

  const shown = rows ? rows.length : 0
  const reload = () => load(Math.max(PAGE, shown))
  const set = (k) => (e) => setF({ ...f, search: text, [k]: e.target.value })
  const filtered = text || f.status !== 'all' || f.pay !== 'all' || f.when !== 'any'
  const clear = () => { setText(''); setF(NO_FILTERS) }

  return (
    <>
      <div className="adminrow">
        <input type="search" aria-label="Search orders" placeholder="Search name, phone, email or AT-number" style={{ flex: 1, minWidth: 220 }} value={text} onChange={(e) => setText(e.target.value)} />
        <select aria-label="Order status" value={f.status} onChange={set('status')}>
          <option value="all">Any status</option><option value="todo">To prepare</option><option value="active">All except cancelled</option>
          {OPTS.map((x) => <option key={x[0]} value={x[0]}>{x[1]}</option>)}
        </select>
        <select aria-label="Payment" value={f.pay} onChange={set('pay')}>
          <option value="all">Any payment</option><option value="pending">Unpaid</option><option value="paid">Paid</option><option value="failed">Payment failed</option>
        </select>
        <select aria-label="Date" value={f.when} onChange={set('when')}>
          <option value="any">Any date</option><option value="today">Today</option><option value="week">This week</option>
        </select>
      </div>
      <div className="adminrow">
        <span className="small" role="status">{busy ? 'Loading orders…' : rows ? (total ? `Showing ${shown} of ${total} order${total === 1 ? '' : 's'}` : '') : ''}</span>
        <button className="btn alt" type="button" disabled={busy} onClick={reload}>Refresh</button>
        {filtered && <button className="btn alt" type="button" onClick={clear}>Clear filters</button>}
      </div>
      {err && <p className="warn">{err}</p>}
      {rows && !rows.length && !busy && !err && <p className="small">{filtered ? 'No orders match. Try a different search or clear the filters.' : 'No customer orders yet.'}</p>}
      <div className="small">{(rows || []).map((o) => <OrderRow key={o.id + (o.order_status || '') + (o.payment_status || '')} o={o} reload={reload} onPrint={onPrint} />)}</div>
      {shown < total && <div style={{ textAlign: 'center', margin: '18px 0' }}><button className="btn alt" type="button" disabled={busy} onClick={() => load(shown + PAGE)}>Load more orders ({total - shown} more)</button></div>}
    </>
  )
}
