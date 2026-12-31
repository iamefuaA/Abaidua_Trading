import { useCallback, useEffect, useState } from 'react'
import { useShop } from '../ShopContext'
import { cloud } from '../lib/supabase'
import { money } from '../lib/shop'
import { statusLabel } from '../lib/plankit'
import { applyFilters, countOrders, fetchAll, loadActivePlans, startOf } from './orderQuery'

const LOW = 5
const CARDS = [
  { key: 'today', label: "Today's orders", hint: 'Not counting cancelled', filters: { status: 'active', when: 'today' } },
  { key: 'todo', label: 'To prepare', hint: 'New or being prepared', filters: { status: 'todo' } },
  { key: 'unpaid', label: 'Unpaid orders', hint: 'Includes Save-to-buy plans still open', filters: { status: 'active', pay: 'pending' } },
]

/** Money for this week: paid orders placed this week, plus confirmed Save-to-buy payments received this week. */
async function weekSales() {
  const since = startOf('week')
  const paid = await fetchAll(() => cloud.from('orders').select('id,total,order_status').eq('payment_status', 'paid').is('payment_deadline', null).gte('created_at', since).order('id'))
  const orders = paid.filter((o) => o.order_status !== 'cancelled').reduce((a, o) => a + Number(o.total || 0), 0)
  const pays = await fetchAll(() => cloud.from('payments').select('id,amount,order_id').eq('status', 'success').gte('created_at', since).order('id'))
  let plans = 0
  if (pays.length) {
    const ids = new Set((await fetchAll(() => cloud.from('orders').select('id').not('payment_deadline', 'is', null).order('id'))).map((o) => o.id))
    plans = pays.filter((p) => ids.has(p.order_id)).reduce((a, p) => a + Number(p.amount || 0), 0)
  }
  return { orders, plans }
}

export default function Overview({ openOrders, editProduct }) {
  const { products } = useShop()
  const [d, setD] = useState({})
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(true)

  const load = useCallback(async () => {
    setBusy(true); setErr('')
    const recent = async () => {
      await loadActivePlans()
      const r = await applyFilters(cloud.from('orders').select('*'), {}).order('created_at', { ascending: false }).limit(5)
      if (r.error) throw r.error
      return r.data
    }
    const jobs = { ...Object.fromEntries(CARDS.map((c) => [c.key, countOrders(c.filters)])), sales: weekSales(), recent: recent() }
    const keys = Object.keys(jobs)
    const res = await Promise.allSettled(Object.values(jobs))
    const next = {}
    let bad = ''
    res.forEach((r, i) => { if (r.status === 'fulfilled') next[keys[i]] = r.value; else bad = r.reason.message || 'Please try again.' })
    setD(next); setErr(bad && 'Some figures could not be loaded: ' + bad); setBusy(false)
  }, [])
  useEffect(() => { load() }, [load])

  const val = (v) => (v == null ? (busy ? '…' : '–') : v)
  const low = products.filter((p) => !p.hide && p.stock != null && p.stock !== '' && Number(p.stock) <= LOW).sort((a, b) => a.stock - b.stock)

  return (
    <>
      <div className="ovcards">
        {CARDS.map((c) => (
          <button className="ovcard" type="button" key={c.key} onClick={() => openOrders(c.filters)}>
            <span>{c.label}</span><b>{val(d[c.key])}</b><small>{c.hint}</small>
          </button>
        ))}
        <div className="ovcard">
          <span>Sales this week</span><b>{val(d.sales && money(d.sales.orders + d.sales.plans))}</b>
          <small>{d.sales ? `Paid orders ${money(d.sales.orders)} · Save-to-buy ${money(d.sales.plans)}` : 'Paid orders and Save-to-buy payments'}</small>
        </div>
      </div>
      <div className="adminrow"><button className="btn alt" type="button" disabled={busy} onClick={load}>{busy ? 'Loading…' : 'Refresh'}</button><span className="small">Weeks start on Monday.</span></div>
      {err && <p className="warn">{err}</p>}
      <div className="ovcols">
        <div className="pfq">
          <h3>Latest orders</h3>
          {(d.recent || []).map((o) => (
            <button className="ovrow" type="button" key={o.id} onClick={() => openOrders({ search: o.order_number ? 'AT-' + o.order_number : o.customer_phone || o.customer_name || '' })}>
              <span><b>{o.order_number ? 'AT-' + o.order_number + ' · ' : ''}{o.customer_name}</b><small>{new Date(o.created_at).toLocaleString()} · {statusLabel(o)} · {o.payment_status || 'pending'}</small></span>
              <b>{money(o.total)}</b>
            </button>
          ))}
          {d.recent && !d.recent.length && <p className="small">No customer orders yet.</p>}
        </div>
        <div className="pfq">
          <h3>Low stock</h3>
          {low.map((p) => (
            <button className="ovrow" type="button" key={p.id} onClick={() => editProduct(p.id)}>
              <span><b>{p.n}</b><small>Tap to restock</small></span>
              <b className={p.stock <= 0 ? 'req' : ''}>{p.stock <= 0 ? 'Out of stock' : p.stock + ' left'}</b>
            </button>
          ))}
          {!low.length && <p className="small">Nothing is running low. Products without a stock number are not checked.</p>}
        </div>
      </div>
    </>
  )
}
