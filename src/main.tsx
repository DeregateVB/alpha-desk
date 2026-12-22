import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { gameStore } from './engine/store'
import './index.css'

gameStore.start()

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
