import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import ShopApp from './ShopApp'

createRoot(document.getElementById('root')).render(<StrictMode><ShopApp /></StrictMode>)
