import { createRoot } from 'react-dom/client'
import './styles.css'
import { problem } from './supabase'

async function start() {
  const root = createRoot(document.getElementById('root'))
  if (problem) {
    root.render(
      <main><div className="card">
        <h1>Konfigurasi belum benar</h1>
        <div className="msg err">{problem}</div>
        <p className="mu">Buka file <b>.env</b>, periksa tiga baris variabel (URL, key, domain), simpan, lalu hentikan server (Ctrl+C) dan jalankan <b>npm run dev</b> lagi.</p>
      </div></main>
    )
    return
  }
  const { default: App } = await import('./App')
  root.render(<App />)
}
start()
