import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './policies.css'
import PoliciesApp from './PoliciesApp'

createRoot(document.getElementById('root')).render(<StrictMode><PoliciesApp /></StrictMode>)
