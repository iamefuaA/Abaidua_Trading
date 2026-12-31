import { cloud } from '../lib/supabase'

export const NO_FILTERS = { search: '', status: 'all', pay: 'all', when: 'any' }

/** Start of today / this week (Monday). Ghana time is UTC, so UTC dates are the shop's dates. */
export function startOf(when) {
  const d = new Date()
  d.setUTCHours(0, 0, 0, 0)
  if (when === 'week') d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString()
}

// Unpaid Save-to-buy plans that have received at least one payment.
let activePlans = []
export async function loadActivePlans() {
  const [o, p] = await Promise.all([
    cloud.from('orders').select('id').not('payment_deadline', 'is', null).eq('payment_status', 'pending').limit(1000),
    cloud.from('payments').select('order_id').eq('status', 'success').order('order_id').limit(1000),
  ])
  const paid = new Set((p.data || []).map((x) => x.order_id))
  activePlans = (o.data || []).map((x) => x.id).filter((id) => paid.has(id)).slice(0, 200)
  return activePlans
}

/** A checkout nobody paid for is not an order. */
export const isRealOrder = (o) => o.payment_status !== 'pending' || o.manual_order || activePlans.includes(o.id)

/** Adds the admin's filters to an orders query. Used by both the list and the overview counts, so they always agree. */
export function applyFilters(q, { search = '', status = 'all', pay = 'all', when = 'any' }) {
  if (status === 'todo') q = q.or('order_status.in.(new,processing),order_status.is.null')
  else if (status === 'active') q = q.or('order_status.neq.cancelled,order_status.is.null')
  else if (status === 'new') q = q.or('order_status.eq.new,order_status.is.null')
  else if (status !== 'all') q = q.eq('order_status', status)

  const unpaid = ['manual_order.is.true', ...(activePlans.length ? [`id.in.(${activePlans.join(',')})`] : [])]
  if (pay === 'pending') q = q.or(unpaid.join(',')).or('payment_status.eq.pending,payment_status.is.null')
  else if (pay !== 'all') q = q.eq('payment_status', pay)
  else q = q.or(['payment_status.neq.pending', ...unpaid].join(','))

  if (when !== 'any') q = q.gte('created_at', startOf(when))

  // Characters with a special meaning in the query language are dropped from the search text.
  const s = search.replace(/[,()"\\%*:]/g, ' ').trim().replace(/\s+/g, ' ')
  const at = s.match(/^at[- ]?(\d{1,9})$/i)
  if (at) q = q.eq('order_number', Number(at[1]))
  else if (s) {
    const parts = ['customer_name', 'customer_phone', 'customer_email'].map((c) => `${c}.ilike."%${s}%"`)
    if (/^\d{1,9}$/.test(s)) parts.push('order_number.eq.' + Number(s))
    q = q.or(parts.join(','))
  }
  return q
}

export async function countOrders(filters) {
  await loadActivePlans()
  const r = await applyFilters(cloud.from('orders').select('id', { count: 'exact', head: true }), filters)
  if (r.error) throw r.error
  return r.count || 0
}

/** Reads every matching row, 1000 at a time (the database's limit per request). */
export async function fetchAll(makeQuery) {
  const out = []
  for (;;) {
    const r = await makeQuery().range(out.length, out.length + 999)
    if (r.error) throw r.error
    out.push(...r.data)
    if (r.data.length < 1000) return out
  }
}
