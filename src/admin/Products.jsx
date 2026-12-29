import { useEffect, useState } from 'react'
import { useShop } from '../ShopContext'
import { cloud } from '../lib/supabase'
import { CUR, allCats, money, resizeImage, toRow } from '../lib/shop'
import { uploadProductImage } from '../lib/services'
import { hasSaveColumns } from './SaveItems'

const tiersOf = (p) => (p.t || []).slice().sort((a, b) => a[0] - b[0])

function ProductRow({ p, onEdit, onVis }) {
  const t = tiersOf(p), low = t.length ? t[t.length - 1][1] : p.r
  const [busy, setBusy] = useState(false)
  return (
    <div className="prow">
      {p.img ? <img className="pth" alt="" src={p.img} /> : <div className="pth">{p.e || '🎁'}</div>}
      <div className="pinfo">
        <b>{p.n}</b>{p.hide && <span className="badge">Hidden</span>}{p.stock === 0 && <span className="badge">Out of stock</span>}
        <div className="small">{p.r > 0 ? 'Retail ' + money(p.r) : 'Wholesale only'}{t.length ? ' · Wholesale from ' + money(low) + ' (MOQ ' + t[0][0] + ')' : ' · Retail only'}</div>
        <div className="small">{p.stock == null ? 'Stock not tracked' : 'Stock: ' + p.stock}{p.cat ? ' · ' + p.cat : ''}</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <button className="btn" type="button" onClick={onEdit}>Edit</button>
        <button className="btn alt" type="button" disabled={busy} onClick={async () => { setBusy(true); await onVis(); setBusy(false) }}>{p.hide ? 'Show' : 'Hide'}</button>
      </div>
    </div>
  )
}

function emptyForm(p, cats) {
  const t = tiersOf(p).map((x) => ({ q: String(x[0]), p: String(x[1]) }))
  return {
    n: p.n || '', cat: p.cat && cats.includes(p.cat) ? p.cat : p.cat ? '__new' : '', catnew: p.cat && !cats.includes(p.cat) ? p.cat : '',
    d: p.desc || '', e: p.e || '🎁', r: p.r === '' || p.r == null ? '' : String(p.r), was: p.was ? String(p.was) : '', tiers: t.length ? t : [{ q: '', p: '' }],
    stock: p.stock == null ? '' : String(p.stock), adj: '', c: (p.cols || []).join(', '), show: !p.hide, save: !!p.save,
  }
}

function collect(f) {
  const err = {}, p = {}
  p.n = f.n.trim(); if (p.n.length < 2) err.n = 'Enter the product name.'
  p.e = f.e.trim() || '🎁'
  p.cat = f.cat === '__new' ? f.catnew.trim() : f.cat
  if (f.cat === '__new' && !p.cat) err.cat = 'Type the new category name, or pick an existing one.'
  p.desc = f.d.trim()
  const rt = String(f.r).trim(), r = rt ? parseFloat(rt) : 0; p.r = r; if (rt && !(r > 0)) err.r = 'Enter a price above 0, or leave it blank for wholesale only.'
  const wt = String(f.was || '').trim(); p.was = wt ? parseFloat(wt) : 0
  if (wt && !(p.was > r && r > 0)) err.was = 'The old price must be higher than the retail price. Leave it blank for no sale.'
  const tiers = []; let bad = false
  f.tiers.forEach((row) => {
    const a = row.q.trim(), b = row.p.trim()
    if (a === '' && b === '') return
    const qn = parseInt(a, 10), pr = parseFloat(b)
    if (!(qn >= 1) || String(qn) !== a || !(pr > 0)) { bad = true; return }
    tiers.push([qn, pr])
  })
  if (bad) err.t = 'Each price level needs a whole-number quantity and a price above 0.'
  else if (!tiers.length && !rt) err.t = 'Enter a retail price, a wholesale price, or both.'
  else {
    tiers.sort((a, b) => a[0] - b[0])
    for (let i = 1; i < tiers.length; i++) if (tiers[i][0] === tiers[i - 1][0]) { err.t = 'Two price levels have the same quantity.'; break }
    if (!err.t) for (let j = 1; j < tiers.length; j++) if (tiers[j][1] > tiers[j - 1][1]) { err.t = 'Price each should not go up as the quantity goes up.'; break }
    if (!err.t && r > 0 && tiers.some((t) => t[1] > r)) err.t = 'A wholesale price is higher than the retail price. Please check it.'
  }
  p.t = tiers; p.moq = tiers.length ? tiers[0][0] : 1
  const st = f.stock.trim(), adj = f.adj.trim().replace('−', '-')
  let stock = null
  if (st !== '') { if (!/^\d+$/.test(st)) err.stock = 'Stock must be a whole number (0 or more), or leave it empty.'; else stock = parseInt(st, 10) }
  if (adj !== '') {
    if (!/^[+-]?\d+$/.test(adj)) err.adj = 'Use a number like -3 or +20.'
    else if (stock == null) err.adj = 'Enter the current stock above first.'
    else { stock += parseInt(adj, 10); if (stock < 0) err.adj = 'That would make the stock negative.' }
  }
  p.stock = stock
  p.cols = f.c.split(',').map((x) => x.trim()).filter(Boolean)
  p.hide = !f.show
  return { err, p }
}

function ProductForm({ old, cats, onDone, unsaved, newOnSave }) {
  const { products, loadStorefront } = useShop()
  const canSave = hasSaveColumns(products)
  const [f, setF] = useState(() => emptyForm(old || { n: '', e: '🎁', img: '', r: '', t: [], cols: [], cat: '', desc: '', stock: null, hide: false, save: newOnSave }, cats))
  const [img, setImg] = useState(old ? old.img : '')
  const [err, setErr] = useState({})
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(false)
  // Lets the admin menu warn before leaving with unsaved changes.
  useEffect(() => { unsaved.current = dirty; return () => { unsaved.current = false } }, [dirty, unsaved])
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }); setDirty(true) }
  const setTier = (i, k, v) => { setF({ ...f, tiers: f.tiers.map((t, j) => (j === i ? { ...t, [k]: v } : t)) }); setDirty(true) }
  const rmTier = (i) => { setF({ ...f, tiers: f.tiers.length > 1 ? f.tiers.filter((_, j) => j !== i) : [{ q: '', p: '' }] }); setDirty(true) }
  const leave = () => { if (dirty && !confirm('Leave without saving? Your changes will be lost.')) return; onDone() }
  const st = parseInt(f.stock, 10), a = parseInt((f.adj || '').replace('−', '-'), 10)

  const save = async () => {
    const c = collect(f)
    setErr(c.err)
    const first = Object.keys(c.err)[0]
    if (first) { setMsg('Please fix the highlighted fields.'); setTimeout(() => { const el = document.getElementById('e_' + first); if (el) el.scrollIntoView({ block: 'center' }) }, 0); return }
    setBusy(true); setMsg('')
    try {
      const p = c.p
      p.id = old ? old.id : 'p' + Date.now()
      p.img = img
      if (canSave) p.save = f.save
      const image = await uploadProductImage(p)
      const u = await cloud.from('products').upsert(toRow(p, image), { onConflict: 'legacy_id' })
      if (u.error) throw u.error
      await loadStorefront()
      onDone('Saved "' + p.n + '". It is live on the shop' + (p.hide ? ' (hidden from customers).' : '.'))
      window.scrollTo(0, 0)
    } catch (e) {
      setMsg('Save failed: ' + (e.message || e) + ' Nothing was changed on the shop.')
      setBusy(false)
    }
  }
  const del = async () => {
    if (!confirm('Delete "' + old.n + '" from the shop? This cannot be undone.')) return
    const d = await cloud.from('products').delete().eq('legacy_id', String(old.id))
    if (d.error) { setMsg('Could not delete: ' + d.error.message); return }
    await loadStorefront(); onDone('Deleted "' + old.n + '".')
  }
  const Err = ({ k }) => <div className="pferr" id={'e_' + k}>{err[k] || ''}</div>

  return (
    <form onSubmit={(e) => e.preventDefault()}>
      <button className="btn alt" type="button" onClick={leave}>← Back to products</button>
      <h3 style={{ margin: '14px 0 0' }}>{old ? 'Edit product' : 'Add a product'}</h3>
      <p className="small">Fields marked <span className="req">*</span> are required. Nothing changes on the shop until you press <b>Save product</b>.</p>
      <div className="pfq"><label htmlFor="pf_n">Product name <span className="req">*</span></label><input type="text" id="pf_n" value={f.n} onChange={set('n')} placeholder="e.g. Dried flower glass cup" /><Err k="n" /></div>
      <div className="pfq"><label htmlFor="pf_cat">Category</label><div className="help">Customers use this to filter products.</div>
        <select id="pf_cat" value={f.cat} onChange={set('cat')}>
          <option value="">No category</option>{cats.map((c) => <option key={c} value={c}>{c}</option>)}<option value="__new">+ New category…</option>
        </select>
        {f.cat === '__new' && <input type="text" placeholder="New category name" autoFocus style={{ marginTop: 8 }} value={f.catnew} onChange={set('catnew')} />}
        <Err k="cat" /></div>
      <div className="pfq"><label htmlFor="pf_d">Description</label><div className="help">Size, volume, material, etc.</div><textarea id="pf_d" rows="3" placeholder="e.g. 500ml, 24cm tall, glass" value={f.d} onChange={set('d')} /></div>
      <div className="pfq"><div className="lab">Photo</div><div className="help">Square photos look best. It is resized automatically.</div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          {img ? <img className="pth" alt="" style={{ width: 96, height: 96 }} src={img} /> : null}
          <div>
            <input type="file" accept="image/*" onChange={async (e) => { const file = e.target.files && e.target.files[0]; if (file) { setImg(await resizeImage(file)); setDirty(true) } }} /><br />
            <button className="btn alt" type="button" style={{ marginTop: 6 }} onClick={() => { setImg(''); setDirty(true) }}>Remove photo</button>
          </div>
        </div>
        <label htmlFor="pf_e" style={{ marginTop: 10 }}>Icon (shown when there is no photo)</label><input type="text" id="pf_e" value={f.e} onChange={set('e')} style={{ maxWidth: 120 }} />
      </div>
      <div className="pfq"><label htmlFor="pf_r">Retail price ({CUR})</label><div className="help">The price for one item. Leave blank if wholesale only.</div><input type="number" id="pf_r" min="0" step="0.01" inputMode="decimal" value={f.r} onChange={set('r')} /><Err k="r" /></div>
      <div className="pfq"><label htmlFor="pf_was">Old price ({CUR}), for sales</label><div className="help">Optional. Shown crossed out beside the retail price. Leave blank when there is no sale.</div><input type="number" id="pf_was" min="0" step="0.01" inputMode="decimal" value={f.was} onChange={(e) => setF((v) => ({ ...v, was: e.target.value }))} />{err.was && <p className="warn" role="alert">{err.was}</p>}</div>
      <div className="pfq"><div className="lab">Wholesale prices</div><div className="help">Leave blank if retail only. The first row is the minimum order quantity (MOQ). Example: from 24 pieces at 12.00 each, from 48 pieces at 10.50 each.</div>
        <div>{f.tiers.map((t, i) => (
          <div className="tierrow" key={i}>
            <input type="number" min="1" step="1" inputMode="numeric" placeholder="From quantity" value={t.q} onChange={(e) => setTier(i, 'q', e.target.value)} />
            <input type="number" min="0" step="0.01" inputMode="decimal" placeholder="Price each" value={t.p} onChange={(e) => setTier(i, 'p', e.target.value)} />
            <button className="btn alt" type="button" aria-label="Remove this price level" onClick={() => rmTier(i)}>✕</button>
          </div>
        ))}</div>
        <button className="btn alt" type="button" onClick={() => { setF({ ...f, tiers: [...f.tiers, { q: '', p: '' }] }); setDirty(true) }}>+ Add price level</button><Err k="t" /></div>
      <div className="pfq"><label htmlFor="pf_stock">Stock quantity</label><div className="help">Leave empty if you do not want to track stock.</div>
        <input type="number" id="pf_stock" min="0" step="1" inputMode="numeric" value={f.stock} onChange={set('stock')} /><Err k="stock" />
        {old && <>
          <label htmlFor="pf_adj" style={{ marginTop: 10 }}>Add or remove stock (optional)</label><div className="help">For example −3 after sales, or +20 after restocking.</div>
          <input type="text" id="pf_adj" inputMode="numeric" placeholder="0" value={f.adj} onChange={set('adj')} />
          <div className="small">{!isNaN(st) && !isNaN(a) ? 'New stock will be ' + (st + a) + '.' : ''}</div><Err k="adj" />
        </>}
      </div>
      <div className="pfq"><label htmlFor="pf_c">Colours customers can pick</label><div className="help">Separate with commas, or leave empty. Example: Red, Blue, Green</div><input type="text" id="pf_c" value={f.c} onChange={set('c')} /></div>
      <div className="pfq"><label style={{ display: 'flex', gap: 10, alignItems: 'center', margin: 0 }}><input type="checkbox" checked={f.show} onChange={set('show')} style={{ width: 'auto' }} /> Show this product on the shop</label>
        {canSave && <label style={{ display: 'flex', gap: 10, alignItems: 'center', margin: '12px 0 0' }}><input type="checkbox" checked={f.save} onChange={set('save')} style={{ width: 'auto' }} /> Customers can choose it for Save-to-buy</label>}</div>
      {old && <div className="pfq"><div className="lab">Delete this product</div><div className="help">This removes it from the shop for good.</div><button className="btn alt" type="button" onClick={del}>Delete product</button></div>}
      <div className="pfbar">
        <button className="btn" type="button" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save product'}</button>
        <button className="btn alt" type="button" onClick={leave}>Cancel</button>
        <span className="small" role="status" style={{ color: '#c2410c' }}>{msg}</span>
      </div>
    </form>
  )
}

export default function Products({ initialEdit = null, newOnSave = false, unsaved }) {
  const { products, loadStorefront } = useShop()
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState(initialEdit) // null = list, 'new' = add, otherwise product id
  const [note, setNote] = useState(null)
  const cats = allCats(products)
  const done = (msg) => { setEditing(null); setNote(msg ? { msg, bad: false } : null) }
  if (editing) {
    const old = editing === 'new' ? null : products.find((p) => String(p.id) === String(editing))
    return <ProductForm key={editing} old={old} cats={cats} onDone={done} unsaved={unsaved} newOnSave={newOnSave} />
  }
  const items = products.filter((p) => !q || String(p.n).toLowerCase().includes(q.trim().toLowerCase()))
  const toggleVis = async (p) => {
    const u = await cloud.from('products').update({ hidden: !p.hide }).eq('legacy_id', String(p.id))
    if (u.error) { setNote({ msg: 'Could not change visibility: ' + u.error.message, bad: true }); return }
    await loadStorefront(); setNote({ msg: '"' + p.n + '" is now ' + (p.hide ? 'visible' : 'hidden') + '.' })
  }
  return (
    <>
      <div className="adminrow">
        <button className="btn" type="button" onClick={() => { setNote(null); setEditing('new') }}>+ Add product</button>
        <input type="search" placeholder="Search products" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: 1, minWidth: 160 }} />
      </div>
      {note && <p className="small" style={{ color: note.bad ? '#c2410c' : 'var(--ok,#15803d)' }} role="status">{note.msg}</p>}
      <div className="plist">
        {items.length ? items.map((p) => <ProductRow key={p.id} p={p} onEdit={() => { setNote(null); setEditing(p.id) }} onVis={() => toggleVis(p)} />) : <p className="small">No products found.</p>}
      </div>
    </>
  )
}
