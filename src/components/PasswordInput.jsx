import { useState } from 'react'
import { EyeIcon, EyeOffIcon } from './Icons'

/** Password box with an eye button to show or hide what was typed. Takes the same props as <input>. */
export default function PasswordInput(props) {
  const [show, setShow] = useState(false)
  const label = show ? 'Hide password' : 'Show password'
  return (
    <div className="pwbox">
      <input {...props} type={show ? 'text' : 'password'} autoCapitalize="none" autoCorrect="off" spellCheck="false" />
      <button type="button" aria-label={label} title={label} onClick={() => setShow(!show)}>{show ? <EyeOffIcon /> : <EyeIcon />}</button>
    </div>
  )
}
