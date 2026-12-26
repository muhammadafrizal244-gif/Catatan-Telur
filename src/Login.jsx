import { useState } from 'react'
import { supabase } from './supabase'

export default function Login() {
  const [u, setU] = useState(''), [p, setP] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr('')
    const email = `${u.trim().toLowerCase().split('@')[0]}@${import.meta.env.VITE_LOGIN_DOMAIN || 'faris-farm.app'}`
    const { error } = await supabase.auth.signInWithPassword({ email, password: p })
    if (error) setErr('Nama pengguna atau kata sandi salah.')
    setBusy(false)
  }
  return (
    <main>
      <form className="card" onSubmit={submit}>
        <img className="logo big-logo" src="/icon.svg" alt="" width="80" height="80" />
        <h1>Catatan Telur</h1>
        <p className="mu">Masuk untuk mencatat telur, stok, dan penjualan.</p>
        {err && <div className="msg err" role="alert">{err}</div>}
        <label htmlFor="u">Nama pengguna</label>
        <input id="u" value={u} onChange={e => setU(e.target.value)} autoCapitalize="none" autoComplete="username" />
        <label htmlFor="p">Kata sandi</label>
        <input id="p" type="password" value={p} onChange={e => setP(e.target.value)} autoComplete="current-password" />
        <button className="full" disabled={busy || !u || !p}>{busy ? 'Memproses...' : 'Masuk'}</button>
      </form>
    </main>
  )
}
