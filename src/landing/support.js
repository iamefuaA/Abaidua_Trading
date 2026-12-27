// Shared by the landing page and the admin sign-in page.
import { useEffect, useState } from 'react'

export const mod = (a, n) => ((a % n) + n) % n
const media = (q) => window.matchMedia(q)

export function canUse3D() {
  if (navigator.connection && navigator.connection.saveData) return false
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    if (!gl) return false
    const x = gl.getExtension('WEBGL_lose_context')
    if (x) x.loseContext()
    return true
  } catch (e) { return false }
}

/** Follows a media query. */
export function useMedia(q) {
  const [on, setOn] = useState(() => media(q).matches)
  useEffect(() => {
    const m = media(q), f = () => setOn(m.matches)
    f(); m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [q])
  return on
}
