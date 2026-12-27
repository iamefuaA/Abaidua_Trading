import { useEffect, useMemo, useRef, useState } from 'react'
import { useShop } from '../ShopContext'
import { stockLeft, visible } from '../lib/shop'
import { ChevronIcon } from './Icons'
import { canUse3D, mod, useMedia } from '../landing/support'

const MAX = 6 // product photos shown in the 3D scene. They are pictures only: no names, prices or links.
const STEP = 0.3 // laptop: screens of scrolling per photo
const HEAD = 62 // height of the sticky header

const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t) }

const Intro = () => (
  <>
    <h1>Souvenirs &amp; kitchenware, for your home or your shop</h1>
    <p>Souvenirs, kitchenware, glass cups, bottles, towels, gift bags, keyholders and more. Buy one for yourself, or buy in bulk and watch the price drop as your quantity goes up.</p>
  </>
)

export default function Hero() {
  const { products, ready } = useShop()
  const [ok, setOk] = useState(canUse3D)
  const items = useMemo(() => visible(products).filter((p) => p.img && stockLeft(p) > 0).slice(0, MAX), [products])
  // Rebuild the scene only when the photos themselves change, not on every price or stock update.
  const key = items.map((p) => p.id + p.img).join('|')
  const wide = useMedia('(min-width:1024px) and (min-height:560px) and (min-aspect-ratio:5/4)')
  if (!ok || (ready && items.length < 3)) return <PlainHero photos={items.slice(0, 4)} />
  return <Hero3D key={wide + key} items={ready ? items : []} wide={wide} onFail={() => setOk(false)} />
}

function StartButton() {
  const { goSection } = useShop()
  return <a className="btn" href="#shop" onClick={(e) => { e.preventDefault(); goSection('#shop') }}>Start shopping</a>
}

/** Used when 3D is not available, or the visitor has data saving on. */
function PlainHero({ photos }) {
  return (
    <div className="wrap hero">
      <div className="hero-text">
        <img className="lg" alt="" src="logo.png" />
        <Intro />
        <div className="hero-cta"><StartButton /></div>
      </div>
      {photos.length === 4 && (
        <div className="hero-photos" aria-hidden="true">
          {photos.map((p) => <div key={p.id}><img className="hp-bg" src={p.img} alt="" loading="lazy" /><img className="hp-img" src={p.img} alt="" loading="lazy" /></div>)}
        </div>
      )}
    </div>
  )
}

function Hero3D({ items, wide, onFail }) {
  const n = items.length
  const still = useMedia('(prefers-reduced-motion:reduce)')
  // Laptops: scrolling turns the ring. Phones, tablets and reduced motion: swipe or use the arrows.
  const pinned = wide && !still
  const root = useRef(null), canvas = useRef(null), scene = useRef(null)
  const at = useRef(0) // swipe position; can run past the ends because the ring is a circle
  const [cur, setCur] = useState(pinned ? -1 : 0) // photo in front; -1 is the opening view
  const [up, setUp] = useState(false)
  const [tints, setTints] = useState([])
  const fail = useRef(onFail)
  fail.current = onFail

  useEffect(() => {
    if (!n) return
    let gone = false
    const start = () => import('../landing/scene')
      .then((m) => (gone ? null : m.createScene(canvas.current, items.map((p) => ({ id: p.id, img: p.img })), { lite: !wide, still, onLost: () => fail.current() })))
      .then((s) => {
        if (!s) return
        if (gone) { s.dispose(); return }
        scene.current = s
        setTints(s.tints); setUp(true)
      })
      .catch((e) => { if (!gone) { console.warn('3D landing not available', e); fail.current() } })
    start()
    return () => { gone = true; if (scene.current) scene.current.dispose(); scene.current = null }
    // The parent remounts this component when the photos or the layout change.
  }, [n, wide, still]) // eslint-disable-line react-hooks/exhaustive-deps

  /* laptops: scroll position -> scene */
  useEffect(() => {
    if (!pinned || !n) return
    const onScroll = () => {
      const s = (HEAD - root.current.getBoundingClientRect().top) / (window.innerHeight * STEP)
      const p = Math.min(n - 1, Math.max(0, s - 1)), i = Math.floor(p)
      // Each photo rests in front for a moment before the ring turns on.
      if (scene.current) scene.current.set({ intro: 1 - smooth(s), pos: i + smooth((p - i - 0.2) / 0.6) })
      setCur(s < 0.5 ? -1 : Math.min(n - 1, Math.round(p)))
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll) }
  }, [pinned, n, up])

  const turn = (pos) => {
    at.current = pos
    if (scene.current) scene.current.set({ pos, intro: 0 })
    setCur(mod(Math.round(pos), n))
  }
  const show = (i) => {
    if (pinned) {
      window.scrollTo({ top: root.current.getBoundingClientRect().top + window.scrollY - HEAD + (i + 1) * window.innerHeight * STEP })
    } else {
      const c = Math.round(at.current), d = mod(i - c + n / 2, n) - n / 2
      turn(c + Math.round(d))
    }
  }

  /* swipe, click and pointer tilt */
  const drag = useRef(null)
  const spot = (e) => { const r = canvas.current.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, r] }
  const down = (e) => {
    drag.current = { x: e.clientX, pos: at.current, moved: false }
    if (!pinned) e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = (e) => {
    if (!scene.current) return
    const d = drag.current
    if (d && Math.abs(e.clientX - d.x) > 6) d.moved = true
    if (d && d.moved && !pinned) turn(d.pos - (e.clientX - d.x) / (canvas.current.clientWidth * 0.55))
    if (e.pointerType !== 'mouse') return
    const [x, y, r] = spot(e)
    if (!still) scene.current.set({ px: (x / r.width) * 2 - 1, py: (y / r.height) * 2 - 1 })
    const i = scene.current.pick(x, y)
    canvas.current.style.cursor = i >= 0 && i !== cur ? 'pointer' : ''
  }
  const release = (e) => {
    const d = drag.current
    drag.current = null
    if (!d || !scene.current) return
    if (d.moved) {
      if (pinned) return
      const by = at.current - d.pos // a short flick is enough to move on by one
      turn(Math.abs(by) > 0.12 && Math.abs(by) < 0.5 ? Math.round(d.pos) + Math.sign(by) : Math.round(at.current))
      return
    }
    const [x, y] = spot(e), i = scene.current.pick(x, y)
    if (i >= 0 && i !== cur) show(i) // a photo at the side comes to the front
  }
  const cancel = () => { if (drag.current && !pinned) turn(Math.round(at.current)); drag.current = null }

  const tint = tints[Math.max(0, cur)]
  return (
    <div ref={root} className={'h3 ' + (pinned ? 'pinned' : wide ? 'wide' : 'lite') + (up ? ' up' : '')}
      style={{ '--tint': tint || 'var(--soft)', '--h3-len': (n || MAX) * STEP + 0.25 }}>
      <div className="h3-stage">
        <canvas ref={canvas} className="h3-canvas" aria-hidden="true" onPointerDown={down} onPointerMove={move} onPointerUp={release} onPointerCancel={cancel} />
        {!wide && !up && <img className="lg h3-wait" alt="" src="logo.png" />}
        <div className="h3-copy">
          <div className="h3-words"><Intro /></div>
          {!pinned && up && (
            <div className="h3-turn">
              <button type="button" aria-label="Previous picture" onClick={() => turn(Math.round(at.current) - 1)}><ChevronIcon left /></button>
              <button type="button" aria-label="Next picture" onClick={() => turn(Math.round(at.current) + 1)}><ChevronIcon /></button>
            </div>
          )}
          <div className="hero-cta"><StartButton /></div>
          {wide && up && (
            <div className="h3-thumbs">
              {items.map((x, i) => <button key={x.id} type="button" className={i === cur ? 'on' : ''} aria-label={'Show picture ' + (i + 1)} aria-current={i === cur} onClick={() => show(i)}><img src={x.img} alt="" /></button>)}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
