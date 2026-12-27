import { useEffect, useState } from 'react'
import { cloud } from './lib/supabase'

/** Turns the plain-text policy format (## heading, - bullet, blank line = new paragraph) into elements. */
export function PolicyBody({ body }) {
  const out = []
  let para = [], ul = null
  const fp = () => { if (para.length) { const lines = para; out.push(<p key={out.length}>{lines.map((l, i) => <span key={i}>{i > 0 && <br />}{l}</span>)}</p>); para = [] } }
  const fl = () => { if (ul) { const items = ul; out.push(<ul key={out.length}>{items.map((l, i) => <li key={i}>{l}</li>)}</ul>); ul = null } }
  String(body || '').replace(/\r/g, '').split('\n').forEach((raw) => {
    const l = raw.trim()
    if (!l) { fp(); fl(); return }
    if (l.startsWith('## ')) { fp(); fl(); out.push(<h3 key={out.length}>{l.slice(3)}</h3>); return }
    if (l.startsWith('- ')) { fp(); (ul = ul || []).push(l.slice(2)); return }
    fl(); para.push(l)
  })
  fp(); fl()
  return out
}

const slugNow = () => decodeURIComponent((location.hash || '').slice(1))

export default function PoliciesApp() {
  const [list, setList] = useState(null)
  const [slug, setSlug] = useState(slugNow)
  useEffect(() => {
    cloud.from('policies').select('slug,title,body,sort_order,updated_at').eq('visible', true).order('sort_order').then((r) => {
      setList(r.error || !r.data ? [] : r.data)
    })
    const onHash = () => { setSlug(slugNow()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const cur = list && list.length ? list.find((p) => p.slug === slug) || list[0] : null
  useEffect(() => { if (cur) document.title = cur.title + ' · Abaidua Trading Enterprise' }, [cur])
  const d = cur && cur.updated_at ? new Date(cur.updated_at).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : ''
  return (
    <div className="policies-page">
      <header><div className="wrap"><a className="brand" href="./"><img src="logo.png" alt="" /><span>Abaidua Trading Enterprise</span></a><a className="btn" href="./">← Back to shop</a></div></header>
      <main className="wrap">
        <h1>Our policies</h1>
        <div className="polcols">
        <nav className="tabs" aria-label="Policies">
          {(list || []).map((p) => <a key={p.slug} href={'#' + encodeURIComponent(p.slug)} className={p === cur ? 'on' : ''}>{p.title}</a>)}
        </nav>
        <article className="card">
          {list === null && <p className="small">Loading…</p>}
          {list && !cur && <p>Our policies are coming soon. Please contact us if you have any questions.</p>}
          {cur && <><h2>{cur.title}</h2>{d && <p className="small">Last updated {d}</p>}<PolicyBody body={cur.body} /></>}
        </article>
        </div>
      </main>
      <footer><div className="wrap">© 2026 Abaidua Trading Enterprise. All rights reserved.</div></footer>
    </div>
  )
}
