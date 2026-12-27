const shortD = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '')

/** Progress bar for an order: Received → Preparing → Ready → Delivered. */
export default function OrderTracking({ o, evs = [] }) {
  const st = o.order_status || 'new'
  const last = (keys) => { let r = null; evs.forEach((e) => { if (keys.includes(e.status)) r = e }); return r }
  let note = null
  for (let i = evs.length - 1; i >= 0; i--) {
    if (evs[i].note) { note = <div className="small">Update ({shortD(evs[i].created_at)}): {evs[i].note}</div>; break }
  }
  if (st === 'cancelled') return <><div className="small"><b>Cancelled</b></div>{note}</>
  let idx = { new: 0, save_to_buy: 0, processing: 1, ready: 2, delivered: 3, completed: 3 }[st]
  if (idx == null) idx = 0
  const pk = o.delivery_method === 'Pickup'
  const names = ['Received', 'Preparing', pk ? 'Ready for pickup' : 'Ready for delivery', pk ? 'Collected' : 'Delivered']
  const when = [o.created_at, (last(['processing']) || {}).created_at, (last(['ready']) || {}).created_at, (last(['delivered', 'completed']) || {}).created_at]
  return (
    <>
      <div className="track" aria-label="Order progress">
        {names.map((n, k) => <div key={k} className={'tstep' + (k <= idx ? ' on' : '')}><i />{n}<small>{k <= idx ? shortD(when[k]) : ''}</small></div>)}
      </div>
      {note}
    </>
  )
}
