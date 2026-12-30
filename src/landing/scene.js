// The 3D landing scene: the shop's own photos as cards tied along one printed gift ribbon.
// Loaded on its own (see Hero.jsx) so the rest of the shop does not wait for Three.js.
import {
  BackSide, BufferAttribute, BufferGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide, ExtrudeGeometry,
  FrontSide, Group, ImageLoader, MathUtils, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial,
  PerspectiveCamera, PlaneGeometry, PMREMGenerator, Raycaster, RepeatWrapping, Scene, Shape, ShapeGeometry, SphereGeometry,
  SRGBColorSpace, Texture, Vector2, WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const TAU = Math.PI * 2
const PINK = '#d64f97'
const RING = 3.1 // radius of the circle the cards sit on
const SEG = 360 // ribbon segments

const wrapAngle = (a) => MathUtils.euclideanModulo(a + Math.PI, TAU) - Math.PI

function roundedRect(w, h, r) {
  const s = new Shape(), x = -w / 2, y = -h / 2
  s.moveTo(x + r, y).lineTo(x + w - r, y).quadraticCurveTo(x + w, y, x + w, y + r).lineTo(x + w, y + h - r)
    .quadraticCurveTo(x + w, y + h, x + w - r, y + h).lineTo(x + r, y + h).quadraticCurveTo(x, y + h, x, y + h - r)
    .lineTo(x, y + r).quadraticCurveTo(x, y, x + r, y)
  return s
}

/** A flat band following centre(t), spread along side(t) by width(t). */
function band(n, centre, side, width) {
  const pos = [], uv = [], idx = []
  for (let i = 0; i <= n; i++) {
    const t = i / n, c = centre(t), d = side(t), w = width(t) / 2
    pos.push(c[0] - d[0] * w, c[1] - d[1] * w, c[2] - d[2] * w, c[0] + d[0] * w, c[1] + d[1] * w, c[2] + d[2] * w)
    uv.push(t, 0, t, 1)
    if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function bowGeometry() {
  const up = () => [0, 1, 0]
  const loop = (s) => band(28, (t) => {
    const o = Math.sin(Math.PI * t)
    return [s * 0.42 * o, 0.13 * o, 0.15 * Math.sin(TAU * t)]
  }, up, (t) => 0.09 + 0.17 * Math.sin(Math.PI * t))
  const tail = (s) => band(12, (t) => [s * (0.03 + 0.2 * t), -0.32 * t, 0.05 + 0.05 * Math.sin(Math.PI * t)], () => [1, s * 0.4, 0], (t) => 0.07 + 0.07 * t)
  const knot = new SphereGeometry(0.075, 16, 12)
  knot.scale(1, 1.05, 0.9).translate(0, 0, 0.05)
  return mergeGeometries([loop(1), loop(-1), tail(1), tail(-1), knot.index ? knot : knot.toNonIndexed()])
}

/** Ribbon print: one word of the shop name in each gap between cards, with gold edges. */
function ribbonTexture(n) {
  const words = ['Abaidua', 'Trading', 'Enterprise'], seg = 512
  const c = document.createElement('canvas')
  c.width = seg * n; c.height = 96
  const g = c.getContext('2d')
  g.fillStyle = PINK; g.fillRect(0, 0, c.width, 96)
  g.fillStyle = '#f3d28b'; g.fillRect(0, 6, c.width, 4); g.fillRect(0, 86, c.width, 4)
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.font = '700 52px "Segoe UI",system-ui,sans-serif'
  for (let i = 0; i < n; i++) {
    g.save(); g.translate(seg * (i + 0.5), 49); g.scale(0.85, 1)
    g.fillText(words[i % 3], 0, 0)
    g.restore()
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace; t.anisotropy = 8
  return t
}

/** A soft drop shadow that sits behind each card. */
function shadowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  g.shadowColor = 'rgba(90,20,55,.42)'; g.shadowBlur = 18; g.shadowOffsetX = 200
  g.fillStyle = '#000'; g.fillRect(-200 + 22, 22, 84, 84)
  return new CanvasTexture(c)
}

/** The colour that stands out most in a photo, used to tint the page behind it. */
function mainColour(img) {
  try {
    const c = document.createElement('canvas')
    c.width = c.height = 24
    const g = c.getContext('2d', { willReadFrequently: true })
    g.drawImage(img, 0, 0, 24, 24)
    const d = g.getImageData(0, 0, 24, 24).data
    let r = 0, gr = 0, b = 0, sum = 0
    for (let i = 0; i < d.length; i += 4) {
      const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2])
      const w = ((hi - lo) / 255) ** 2 + 0.001
      r += d[i] * w; gr += d[i + 1] * w; b += d[i + 2] * w; sum += w
    }
    // Keep the hue but make it lively enough to read as a colour, not a grey.
    const hsl = new Color(`rgb(${Math.round(r / sum)},${Math.round(gr / sum)},${Math.round(b / sum)})`).getHSL({}, SRGBColorSpace)
    return `hsl(${Math.round(hsl.h * 360)} ${Math.round(Math.max(hsl.s, 0.55) * 100)}% 55%)`
  } catch (e) { return '' }
}

/**
 * items: [{ id, img }]. lite: phones and tablets (centred, draws only while something moves).
 * roomy: on a tall canvas, stand further back so more of the ring shows.
 * Resolves once the photos are in; rejects if too few of them load.
 */
export async function createScene(canvas, items, { lite, still, roomy, onLost }) {
  const loader = new ImageLoader()
  loader.setCrossOrigin('anonymous')
  const loaded = await Promise.all(items.map((it) => loader.loadAsync(it.img).then((img) => ({ ...it, img }), () => null)))
  if (loaded.some((x) => !x)) throw new Error('Some product photos did not load')

  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1.75 : 2))
  const scene = new Scene()
  const pmrem = new PMREMGenerator(renderer)
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04)
  scene.environment = env.texture
  scene.environmentIntensity = 0.75
  pmrem.dispose()
  const key = new DirectionalLight('#fff3ea', 1.7)
  key.position.set(-3, 5, 6)
  scene.add(key)

  const camera = new PerspectiveCamera(32, 1, 0.1, 40)
  const world = new Group()
  scene.add(world)

  /* cards */
  const n = loaded.length, step = TAU / n
  const bowGeo = bowGeometry()
  const satin = new MeshPhysicalMaterial({ color: PINK, roughness: 0.42, sheen: 0.6, sheenColor: new Color('#ffd3e8'), sheenRoughness: 0.4, side: DoubleSide })
  const edge = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.35 })
  const disposables = [bowGeo, satin, edge, env]
  const shade = new MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, toneMapped: false })
  disposables.push(shade, shade.map)
  const cards = loaded.map((it) => {
    const ar = MathUtils.clamp(it.img.naturalWidth / it.img.naturalHeight, 0.5, 1.8)
    const w = 2.15 * Math.sqrt(ar), h = 2.15 / Math.sqrt(ar)
    const tex = new Texture(it.img)
    tex.colorSpace = SRGBColorSpace; tex.anisotropy = 8; tex.needsUpdate = true
    const photo = new MeshBasicMaterial({ map: tex, toneMapped: false })
    const face = new ShapeGeometry(roundedRect(w, h, 0.13), 8)
    const p = face.attributes.position, uv = face.attributes.uv
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5)
    const body = new ExtrudeGeometry(roundedRect(w + 0.1, h + 0.1, 0.17), { depth: 0.07, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 8 })
    const g = new Group(), front = new Mesh(face, photo)
    front.position.z = 0.09
    const bow = new Mesh(bowGeo, satin)
    bow.position.set(0, h / 2 + 0.07, 0.1)
    const under = new PlaneGeometry(w * 1.45, h * 1.4)
    const shadow = new Mesh(under, shade)
    shadow.position.set(0.05, -0.12, -0.08)
    disposables.push(under)
    g.add(shadow, new Mesh(body, edge), front, bow)
    world.add(g)
    disposables.push(tex, photo, face, body)
    return { g, photo, w, h }
  })

  /* ribbon: reshaped each frame so it keeps weaving in front of and behind the cards */
  const ribGeo = band(SEG, (t) => [t, 0, 0], () => [0, 1, 0], () => 1)
  const print = ribbonTexture(n)
  const ribFront = new MeshPhysicalMaterial({ map: print, roughness: 0.42, sheen: 0.5, sheenColor: new Color('#ffd3e8'), side: FrontSide })
  const ribBack = new MeshPhysicalMaterial({ color: '#b93d80', roughness: 0.5, side: BackSide })
  const ribA = new Mesh(ribGeo, ribFront), ribB = new Mesh(ribGeo, ribBack)
  ribA.frustumCulled = ribB.frustumCulled = false
  world.add(ribA, ribB)
  disposables.push(ribGeo, print, ribFront, ribBack)

  const lift = (th) => (1 - Math.cos(th)) * 0.5
  const shapeRibbon = (pos, time) => {
    const a = ribGeo.attributes.position
    for (let i = 0; i <= SEG; i++) {
      const phi = (i / SEG) * TAU, th = phi - pos * step
      const r = RING - 0.34 * Math.cos(n * phi)
      const twist = 0.5 * Math.sin(n * phi) + 0.12 * Math.sin(phi * 2 + time)
      const y = lift(th) - 0.62 + 0.3 * Math.sin(phi * 3) + 0.05 * Math.sin(phi * 2 + time)
      const s = Math.sin(th), c = Math.cos(th), hw = 0.25
      const dy = Math.cos(twist) * hw, dr = Math.sin(twist) * hw
      a.setXYZ(i * 2, (r - dr) * s, y - dy, (r - dr) * c - RING)
      a.setXYZ(i * 2 + 1, (r + dr) * s, y + dy, (r + dr) * c - RING)
    }
    a.needsUpdate = true
    ribGeo.computeVertexNormals()
  }

  /* state */
  const want = { pos: 0, intro: lite ? 0 : 1, px: 0, py: 0 }
  const now = { ...want }
  let raf = 0, visible = false, last = 0, time = 0, W = 0, H = 0

  const draw = () => {
    shapeRibbon(now.pos, time)
    cards.forEach((c, i) => {
      const th = wrapAngle((i - now.pos) * step), near = Math.max(0, 1 - Math.abs(th) / step)
      const focus = near * near * (3 - 2 * near) * (1 - now.intro)
      c.g.position.set(RING * Math.sin(th), lift(th) + Math.sin(time * 0.9 + i * 1.7) * 0.035, RING * Math.cos(th) - RING + focus * 0.9)
      c.g.rotation.set(0, th * 0.42, Math.sin(time * 0.7 + i) * 0.012)
      const back = (1 - Math.cos(th)) / 2
      c.photo.color.setScalar(1 - 0.3 * back)
    })
    const e = now.intro
    world.rotation.set(0.05 + e * 0.13 + now.py * 0.05, now.px * 0.1, 0)
    world.position.y = -0.18 - e * 0.05
    world.position.z = -e * 1.6
    renderer.render(scene, camera)
  }
  const frame = (t) => {
    raf = 0
    const dt = MathUtils.clamp((t - last) / 1000, 0.004, 0.3) // slow devices take bigger steps, so the picture keeps up with the words
    last = t
    if (!still) time += dt
    let moving = 0
    for (const k in now) {
      const d = want[k] - now[k]
      now[k] = still || Math.abs(d) < 0.0005 ? want[k] : now[k] + d * (1 - Math.exp(-dt * 7))
      moving += Math.abs(want[k] - now[k])
    }
    draw()
    // Phones stop drawing once everything has settled, to save battery.
    if (visible && (moving > 0 || (!lite && !still))) raf = requestAnimationFrame(frame)
  }
  const wake = () => { if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(frame) } }

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h || (w === W && h === H)) return
    W = w; H = h
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    const half = Math.tan(MathUtils.degToRad(16))
    // Far enough back that the front card and its bow always fit, whatever the shape of the screen.
    const dist = lite ? Math.max(3.75 / 2 / half, 2.9 / 2 / (half * camera.aspect)) * (roomy && h > 420 ? 1.35 : 1) : Math.max(4.2 / 2 / half, 7.7 / 2 / (half * camera.aspect))
    camera.position.set(0, 0.1, dist + 0.9)
    // On laptops the words are on the left, so slide the picture right without distorting it.
    if (lite) camera.clearViewOffset(); else camera.setViewOffset(w, h, -w * 0.235, 0, w, h)
    camera.updateProjectionMatrix()
    draw()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake() })
  io.observe(canvas)
  const lost = (e) => { e.preventDefault(); onLost() }
  canvas.addEventListener('webglcontextlost', lost)
  resize()

  const ray = new Raycaster(), pt = new Vector2()
  return {
    tints: loaded.map((x) => mainColour(x.img)),
    set(o) { Object.assign(want, o); wake() },
    /** Which card is under this point of the canvas, or -1. */
    pick(x, y) {
      pt.set((x / W) * 2 - 1, 1 - (y / H) * 2)
      ray.setFromCamera(pt, camera)
      const hit = ray.intersectObjects(cards.map((c) => c.g), true)[0]
      return hit ? cards.findIndex((c) => c.g === hit.object.parent) : -1
    },
    dispose() {
      cancelAnimationFrame(raf); visible = false
      ro.disconnect(); io.disconnect()
      canvas.removeEventListener('webglcontextlost', lost)
      disposables.forEach((d) => d.dispose())
      renderer.dispose()
    },
  }
}
