import { useEffect, useMemo, useRef, useState } from 'react'
import { useShop } from '../ShopContext'
import { stockLeft, visible } from '../lib/shop'
import { canUse3D, mod, useMedia } from '../landing/support'

const PHOTOS = ['cups', 'bows', 'colr', 'p1796897322335', 'bott', 'p1796897428970']
const EVERY = 4000 // ms each product stays in front

/** The landing page's 3D ring, as decoration beside the sign-in form. paused: hold still (someone is typing). */
export default function SignInScene({ paused }) {
  const { products, ready } = useShop()
  const [ok, setOk] = useState(canUse3D)
  const items = useMemo(() => visible(products).filter((p) => p.img && stockLeft(p) > 0).slice(0, 6), [products])
  if (!ok || (ready && items.length < 3)) {
    return (
      <div className="signin-photos" aria-hidden="true">
        {PHOTOS.map((p) => <img key={p} src={`products/${p}.jpg`} alt="" />)}
      </div>
    )
  }
  return <Ring key={ready ? items.map((p) => p.id + p.img).join('|') : ''} items={ready ? items : []} paused={paused} onFail={() => setOk(false)} />
}

function Ring({ items, paused, onFail }) {
  const n = items.length
  const still = useMedia('(prefers-reduced-motion:reduce)')
  const canvas = useRef(null), scene = useRef(null), at = useRef(0), drag = useRef(null)
  const [tints, setTints] = useState(null) // set once the scene is showing
  const [cur, setCur] = useState(0)

  useEffect(() => {
    if (!n) return
    let gone = false
    import('../landing/scene')
      .then((m) => (gone ? null : m.createScene(canvas.current, items.map((p) => ({ id: p.id, img: p.img })), { lite: true, roomy: true, still, onLost: onFail })))
      .then((s) => {
        if (!s) return
        if (gone) { s.dispose(); return }
        scene.current = s
        setTints(s.tints)
      })
      .catch((e) => { if (!gone) { console.warn('3D sign-in not available', e); onFail() } })
    return () => { gone = true; if (scene.current) scene.current.dispose(); scene.current = null }
    // The parent remounts this component when the photos change.
  }, [n, still]) // eslint-disable-line react-hooks/exhaustive-deps

  const turn = (pos) => {
    at.current = pos
    if (scene.current) scene.current.set({ pos })
    setCur(mod(Math.round(pos), n))
  }
  useEffect(() => {
    if (!tints || paused || still) return
    const t = setInterval(() => { if (!drag.current && !document.hidden) turn(Math.round(at.current) + 1) }, EVERY)
    return () => clearInterval(t)
  }, [tints, paused, still]) // eslint-disable-line react-hooks/exhaustive-deps

  const down = (e) => { drag.current = { x: e.clientX, pos: at.current }; e.currentTarget.setPointerCapture(e.pointerId) }
  const move = (e) => { if (drag.current) turn(drag.current.pos - (e.clientX - drag.current.x) / (canvas.current.clientWidth * 0.55)) }
  const up = () => {
    const d = drag.current
    drag.current = null
    if (!d) return
    const by = at.current - d.pos // a short flick is enough to move on by one
    turn(Math.abs(by) > 0.12 && Math.abs(by) < 0.5 ? Math.round(d.pos) + Math.sign(by) : Math.round(at.current))
  }
  return (
    <div className={'signin-3d' + (tints ? ' up' : '')} aria-hidden="true" style={{ '--tint': (tints && tints[cur]) || 'var(--soft)' }}>
      <canvas ref={canvas} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
    </div>
  )
}
