import { createRoot } from 'react-dom/client'
import './index.css'
import './nexora.css'
import Cursor from './components/nexora/Cursor'
import App from './App'
import { BrowserRouter } from 'react-router-dom'
import { GlobleProvider } from './context/GlobleContext'
import './config/api'


createRoot(document.getElementById('root')!).render(
  <GlobleProvider>
    <BrowserRouter>
    <App />
    <Cursor />
  </BrowserRouter>
  </GlobleProvider>,
)
