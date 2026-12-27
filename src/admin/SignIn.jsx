import { useState } from 'react'
import PasswordInput from '../components/PasswordInput'
import SignInScene from './SignInScene'

/** Full-screen admin sign-in. onLogin(email, password) returns an error message, or '' when it worked. */
export default function SignIn({ notice, onLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [typing, setTyping] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    setErr(''); setBusy(true)
    try { setErr(await onLogin(email.trim(), password)) } catch (x) { setErr('Sign-in failed. Check your internet connection and try again.') }
    setBusy(false)
  }
  const message = err || notice
  return (
    <div className="signin">
      <SignInScene paused={typing || busy} />
      <main className="signin-side">
        <form className="signin-form" onSubmit={submit} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)}>
          <img className="signin-logo" src="logo.png" alt="Abaidua Trading Enterprise" />
          <h1>Shop admin</h1>
          <p className="signin-sub">Sign in to manage orders, products and settings.</p>
          <label htmlFor="ad_e">Email</label>
          <input id="ad_e" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <label htmlFor="ad_p">Password</label>
          <PasswordInput id="ad_p" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          <div role="alert">{message && <p className="signin-err">{message}</p>}</div>
          <button className="btn signin-go" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
          <a className="signin-back" href="./">← Back to shop</a>
        </form>
      </main>
    </div>
  )
}
