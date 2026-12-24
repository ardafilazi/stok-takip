import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { openDb } from './lib/db'

const root = createRoot(document.getElementById('root')!)
openDb()
  .then(() => root.render(<StrictMode><App /></StrictMode>))
  .catch((e) => root.render(<p style={{ padding: 24 }}>Veritabanı açılamadı: {String(e)}</p>))
