import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import Login from './Login'
import Entri from './Entri'
import Stok from './Stok'
import Jual from './Jual'
import Biaya from './Biaya'
import Laporan from './Laporan'

// [key, label, ownerOnly]
const TABS = [['entri', 'Entri'], ['stok', 'Stok'], ['jual', 'Penjualan'], ['biaya', 'Biaya', true], ['laporan', 'Laporan', true]]

export default function App() {
  const [session, setSession] = useState(undefined), [profile, setProfile] = useState(null), [tab, setTab] = useState('entri'), [perr, setPerr] = useState('')

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    setPerr('')
    if (!session) return setProfile(null)
    supabase.from('profiles').select('full_name,role').eq('id', session.user.id).single()
      .then(({ data, error }) => { if (error || !data) setPerr(error?.message || 'Profil tidak ditemukan.'); else setProfile(data) })
  }, [session])

  if (session && !profile && perr) return (
    <main><div className="card">
      <h1>Gagal memuat akun</h1>
      <div className="msg err">{perr}</div>
      <p className="mu">Biasanya karena izin database belum lengkap. Jalankan bagian GRANT dari schema.sql di Supabase, lalu coba lagi.</p>
      <button className="full alt" onClick={() => supabase.auth.signOut()}>Keluar</button>
    </div></main>
  )

  if (session === undefined || (session && !profile)) return <main><p className="mu">Memuat...</p></main>
  if (!session) return <Login />

  const owner = profile.role === 'pemilik'
  const tabs = TABS.filter(t => !t[2] || owner)
  return (
    <>
      <header>
        <h1 className="brand"><img className="logo" src="/icon.svg" alt="" width="32" height="32" />Catatan Telur</h1>
        <button className="sm alt" onClick={() => supabase.auth.signOut()}>{owner ? 'Pemilik' : 'Pekerja'}: Keluar</button>
      </header>
      <main>
        {tab === 'entri' && <Entri owner={owner} />}
        {tab === 'stok' && <Stok />}
        {tab === 'jual' && <Jual owner={owner} />}
        {tab === 'biaya' && owner && <Biaya />}
        {tab === 'laporan' && owner && <Laporan />}
      </main>
      <nav style={{ gridTemplateColumns: `repeat(${tabs.length},1fr)` }}>
        {tabs.map(([k, n]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{n}</button>)}
      </nav>
    </>
  )
}
