import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import ScrubIn from './ScrubIn.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ScrubIn />
  </StrictMode>,
)
