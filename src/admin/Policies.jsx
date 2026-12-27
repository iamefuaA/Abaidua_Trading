import { useCallback, useEffect, useState } from 'react'
import { cloud } from '../lib/supabase'
import { DRAFTS } from './policyDrafts'

function PolicyRow({ p, say, reload }) {
  const [f, setF] = useState({ title: p.title, body: p.body || '', visible: !!p.visible, sort: String(Number(p.sort_order || 0)) })
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    const r = await cloud.from('policies').update({ title: f.title.trim() || 'Untitled', body: f.body, visible: f.visible, sort_order: parseInt(f.sort, 10) || 0, updated_at: new Date().toISOString() }).eq('id', p.id)
    setBusy(false)
    say(r.error ? 'Could not save: ' + r.error.message : 'Saved.', !r.error)
  }
  const del = async () => {
    if (!confirm('Delete this policy?')) return
    const r = await cloud.from('policies').delete().eq('id', p.id)
    if (r.error) say('Could not delete: ' + r.error.message); else { say('Deleted.', true); reload() }
  }
  return (
    <div className="orderitem">
      <div className="adminrow">
        <input value={f.title} placeholder="Title" style={{ flex: 1, minWidth: 180 }} onChange={(e) => setF({ ...f, title: e.target.value })} />
        <label className="small"><input type="checkbox" checked={f.visible} onChange={(e) => setF({ ...f, visible: e.target.checked })} /> Show</label>
        <label className="small">Order <input type="number" value={f.sort} style={{ width: 70 }} onChange={(e) => setF({ ...f, sort: e.target.value })} /></label>
      </div>
      <textarea rows="10" style={{ width: '100%' }} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
      <div className="adminrow">
        <button className="btn" type="button" disabled={busy} onClick={save}>Save</button>
        <button className="btn alt" type="button" onClick={del}>Delete</button>
        <a className="small" href={'policies.html#' + encodeURIComponent(p.slug)} target="_blank" rel="noopener">View page</a>
      </div>
    </div>
  )
}

export default function Policies() {
  const [rows, setRows] = useState([])
  const [noTable, setNoTable] = useState(false)
  const [m, setM] = useState({ t: '', ok: false })
  const say = (t, ok) => setM({ t: t || '', ok: !!ok })
  const load = useCallback(async () => {
    const r = await cloud.from('policies').select('*').order('sort_order').order('title')
    if (r.error) {
      setRows([]); setNoTable(true)
      say(/relation|does not exist|schema cache|permission/i.test(r.error.message) ? 'The policies table is not set up yet. Run the policies SQL in Supabase first.' : 'Could not load policies: ' + r.error.message)
      return
    }
    setNoTable(false); setRows(r.data || []); say('')
  }, [])
  useEffect(() => { load() }, [load])

  const add = async () => {
    let t = prompt('Policy title (for example: Delivery policy)'); if (!t || !t.trim()) return; t = t.trim()
    const base = t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'policy'
    let slug = base, n = 2
    while (rows.some((p) => p.slug === slug)) slug = base + '-' + n++
    const max = rows.reduce((a, p) => Math.max(a, Number(p.sort_order) || 0), 0)
    const r = await cloud.from('policies').insert({ slug, title: t, body: '', sort_order: max + 10, visible: false })
    if (r.error) say('Could not add: ' + r.error.message); else { await load(); say('Added. Write the text, tick Show, then Save.', true) }
  }
  const seed = async () => {
    const r = await cloud.from('policies').insert(DRAFTS.map((d, i) => ({ slug: d.slug, title: d.title, body: d.body, sort_order: (i + 1) * 10, visible: false })))
    if (r.error) say('Could not add drafts: ' + r.error.message); else { await load(); say('Starter drafts added (hidden). Edit them, tick Show, then Save.', true) }
  }

  return (
    <div style={{ marginTop: 22, paddingTop: 16, borderTop: '1px solid var(--line)' }}>
      <h3 style={{ margin: '0 0 4px' }}>Policies</h3>
      <p className="muted">These appear on your policies page, linked at the bottom of the shop. Write plain text: leave a blank line between paragraphs, start a line with "- " for a bullet and "## " for a heading. Only policies ticked <b>Show</b> are public.</p>
      <div>{rows.map((p) => <PolicyRow key={p.id + (p.updated_at || '')} p={p} say={say} reload={load} />)}</div>
      <div className="adminrow">
        <button className="btn" type="button" onClick={add}>+ Add policy</button>
        {!rows.length && !noTable && <button className="btn alt" type="button" onClick={seed}>Add starter drafts</button>}
      </div>
      <p className="small" role="status" style={{ color: m.ok ? 'var(--ok)' : '#c2410c' }}>{m.t}</p>
    </div>
  )
}
