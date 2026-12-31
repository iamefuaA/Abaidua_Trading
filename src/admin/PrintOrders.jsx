import { useState } from 'react'
import { cloud } from '../lib/supabase'
import { money } from '../lib/shop'
import { orderNo, usePrint } from './print'
import { isRealOrder, loadActivePlans } from './orderQuery'

const LABEL = { todo: 'Orders to prepare', today: "Today's orders", unpaid: 'Unpaid orders', paid: 'Paid orders', all: 'All orders' }
const OS = { new: 'New', processing: 'Processing', ready: 'Ready for delivery', delivered: 'Delivered', completed: 'Completed', cancelled: 'Cancelled', save_to_buy: 'Save-to-buy' }
const PS = { pending: 'Payment pending', paid: 'Paid', failed: 'Payment failed' }

function keep(o, f) {
  if (f === 'todo') return o.order_status === 'new' || o.order_status === 'processing' || !o.order_status
  if (f === 'today') { const d = new Date(); d.setHours(0, 0, 0, 0); return new Date(o.created_at) >= d }
  if (f === 'unpaid') return (o.payment_status || 'pending') === 'pending' && o.order_status !== 'cancelled'
  if (f === 'paid') return o.payment_status === 'paid'
  return true
}

function Sheet({ list, title, one }) {
  const sum = list.reduce((a, o) => a + Number(o.total || 0), 0)
  return (
    <>
      <h1>Abaidua Trading Enterprise · {title}</h1>
      <p className="pmeta">Printed {new Date().toLocaleString()}{one ? '' : ' · ' + list.length + ' order' + (list.length === 1 ? '' : 's') + ' · Total ' + money(sum)}</p>
      {list.map((o) => (
        <div className="po" key={o.id}>
          <div className="ph"><span>{orderNo(o)} · {o.customer_name || ''}</span><span>{new Date(o.created_at).toLocaleString()}</span></div>
          <div>{o.customer_phone || ''}{o.customer_email ? ' · ' + o.customer_email : ''}</div>
          <div>{o.delivery_method || ''}{o.delivery_address ? ' — ' + o.delivery_address : ''}</div>
          <table><tbody>
            <tr><th>Item</th><th>Colour</th><th className="r">Qty</th><th className="r">Amount</th></tr>
            {(o.items || []).map((i, k) => <tr key={k}><td>{i.name || 'Item'}{i.mode === 'wholesale' ? ' (wholesale)' : ''}</td><td>{i.colour || ''}</td><td className="r">{Number(i.quantity || 0)}</td><td className="r">{i.line_total != null ? money(i.line_total) : ''}</td></tr>)}
          </tbody></table>
          <div className="pf"><span>{OS[o.order_status] || o.order_status || 'New'} · {PS[o.payment_status] || o.payment_status || 'Payment pending'}</span><span>Total {money(o.total)}</span></div>
        </div>
      ))}
    </>
  )
}

/** Prints one order (id) or all orders matching filter f. Returns an error/info message, or '' when printing. */
export function usePrintOrders() {
  const print = usePrint()
  return async (id, f = 'todo') => {
    const one = typeof id === 'string' && id.length > 0
    if (!one) await loadActivePlans()
    const q = cloud.from('orders').select('*')
    const r = one ? await q.eq('id', id) : await q.order('created_at', { ascending: false }).limit(500)
    if (r.error) return 'Could not load orders: ' + r.error.message
    const list = (r.data || []).filter((o) => one || (isRealOrder(o) && keep(o, f)))
    if (!list.length) return one ? 'Order not found.' : 'No orders match “' + LABEL[f] + '”.'
    print(<Sheet list={list} one={one} title={one ? 'Order ' + orderNo(list[0]) : LABEL[f]} />)
    return ''
  }
}

export default function PrintOrders() {
  const [f, setF] = useState('todo')
  const [msg, setMsg] = useState('')
  const printOrders = usePrintOrders()
  return (
    <>
      <p className="muted">Choose which orders to print. To print one order, open Orders and use the Print button on that order.</p>
      <div className="adminrow">
        <select value={f} onChange={(e) => setF(e.target.value)} aria-label="Which orders to print">
          {Object.entries(LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="btn" type="button" onClick={async () => { setMsg('Preparing…'); setMsg(await printOrders(null, f)) }}>🖨 Print orders</button>
        <span className="small" role="status">{msg}</span>
      </div>
    </>
  )
}
