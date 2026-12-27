import { useState } from 'react'

export const emptyDelivery = { m: '', a: '', t: '', l: '', p: '', x: '' }

export function useDelivery() {
  const [d, setD] = useState(emptyDelivery)
  const [err, setErr] = useState('')
  return { d, setD, err, setErr }
}

/** Checks the delivery choice. Returns { e: message } or { l: message lines }. */
export function checkDelivery(d) {
  if (!d.m) return { e: 'Please choose Delivery or Pickup.' }
  if (d.m === 'Pickup') return { l: ['Receive by: Pickup'] }
  if (!d.a.trim() || !d.t.trim() || !d.p.trim()) return { e: 'Please fill in the delivery address, town and phone number.' }
  return { l: ['Receive by: Delivery', 'Address: ' + d.a.trim(), 'Town/area: ' + d.t.trim()].concat(d.l.trim() ? ['Landmark: ' + d.l.trim()] : [], ['Delivery phone: ' + d.p.trim()], d.x.trim() ? ['Notes: ' + d.x.trim()] : []) }
}

export default function DeliveryFields({ dlv, settings }) {
  const { d, setD, err, setErr } = dlv
  const set = (k) => (e) => { setD({ ...d, [k]: e.target.value }); if (k === 'm') setErr('') }
  return (
    <div>
      <label className="small">How do you want to receive your order?</label>
      <select value={d.m} onChange={set('m')}>
        <option value="">Choose...</option><option>Delivery</option><option>Pickup</option>
      </select>
      {d.m === 'Delivery' && (
        <div>
          <input className="nm" placeholder="Delivery address / house number" value={d.a} onChange={set('a')} />
          <input className="nm" placeholder="Town / area" value={d.t} onChange={set('t')} />
          <input className="nm" placeholder="Landmark (optional)" value={d.l} onChange={set('l')} />
          <input className="nm" type="tel" placeholder="Phone number for the delivery" value={d.p} onChange={set('p')} />
          <input className="nm" placeholder="Delivery notes (optional)" value={d.x} onChange={set('x')} />
          <p className="small">{settings.delivNote || 'We’ll confirm the delivery fee with you.'}</p>
        </div>
      )}
      {d.m === 'Pickup' && <div className="small">{settings.pickup ? 'Pickup location: ' + settings.pickup : 'We’ll confirm the pickup location with you.'}</div>}
      <p className="warn">{err}</p>
    </div>
  )
}
