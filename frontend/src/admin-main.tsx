import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import AdminApp from './features/admin/AdminApp'
import './features/admin/admin.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AdminApp />
  </StrictMode>,
)
