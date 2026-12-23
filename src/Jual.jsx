import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'
import { today, int, dec, fmt, rp, nice } from './lib'

const G = { bagus: 'Bagus', sedang: 'Sedang' }

export default function Jual({ owner }) {
  const [grade, setGrade] = useState('bagus'), [date, setDate] = useState(today()), [buyer, setBuyer] = useState('')
  const [kg, setKg] = useState(''), [price, setPrice] = useState('')
  const [stock, setStock] = useState({ bagus: 0, sedang: 0 }), [rows, setRows] = useState([])
  const [edit, setEdit] = useState(null), [conf, setConf] = useState(null), [msg, setMsg] = useState(null), [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const [s, r] = await Promise.all([
      supabase.from('stock').select('*'),
      supabase.from('sales').select('*').order('sale_date', { ascending: false }).order('created_at', { ascending: false }).limit(30),
    ])
    setStock(Object.fromEntries((s.data || []).map(x => [x.grade, Number(x.kg)])))
    setRows(r.data || [])
  }, [])
  useEffect(() => { load() }, [load])

  const avail = stock[grade] || 0
  const reset = () => { setEdit(null); setBuyer(''); setKg(''); setPrice('') }

  async function save() {
    const p = { sale_date: date, buyer: buyer.trim(), grade, kg: dec(kg), price_per_kg: price ? int(price) : null }
    if (!p.buyer || !p.kg) return setMsg({ e: 1, t: 'Isi nama pembeli dan berat (kg).' })
    if (!edit && p.kg > avail + 1e-9) return setMsg({ e: 1, t: `Stok tidak cukup. Tersedia ${fmt(avail)} kg.` })
    setBusy(true)
    const q = supabase.from('sales')
    const { error } = edit ? await q.update(p).eq('id', edit) : await q.insert(p)
    setBusy(false)
    if (error) return setMsg({ e: 1, t: /stok/i.test(error.message) ? 'Stok tidak cukup untuk jumlah ini.' : 'Gagal menyimpan. Periksa sinyal lalu coba lagi.' })
    reset(); setMsg({ t: 'Penjualan tersimpan.' }); load()
  }
  async function del(id) {
    const { error } = await supabase.from('sales').delete().eq('id', id)
    setConf(null); setMsg(error ? { e: 1, t: 'Gagal menghapus.' } : { t: 'Penjualan dihapus.' }); load()
  }
  function startEdit(r) {
    setEdit(r.id); setGrade(r.grade); setDate(r.sale_date); setBuyer(r.buyer); setKg(String(r.kg)); setPrice(r.price_per_kg ? String(r.price_per_kg) : '')
    setMsg(null); window.scrollTo(0, 0)
  }

  return (
    <>
      {msg && <div className={'msg' + (msg.e ? ' err' : '')} role="status">{msg.t}</div>}
      <div className="card">
        <h2>{edit ? 'Ubah penjualan' : 'Catat penjualan'}</h2>
        <label>Jenis telur yang dijual</label>
        <div className="seg">{Object.keys(G).map(k => <button key={k} className={(grade === k ? 'on ' : '') + (k === 'sedang' ? 's' : '')} onClick={() => setGrade(k)}>{G[k]}</button>)}</div>
        <div className={'stockbox' + (grade === 'sedang' ? ' y' : '')}>
          <div className="mu" style={{ fontWeight: 600 }}>Stok tersedia, telur {G[grade]}</div>
          <div className={'big ' + (grade === 'sedang' ? 'gy' : 'g')}>{fmt(avail)} kg</div>
        </div>
        <label htmlFor="sd">Tanggal</label><input id="sd" type="date" value={date} onChange={e => e.target.value && setDate(e.target.value)} />
        <label htmlFor="sb">Pembeli</label><input id="sb" value={buyer} onChange={e => setBuyer(e.target.value)} placeholder="Nama pembeli" />
        <div className="row">
          <div><label htmlFor="sk">Berat (kg)</label><input id="sk" inputMode="decimal" placeholder="0" value={kg} onChange={e => setKg(e.target.value)} /></div>
          <div><label htmlFor="sp">Harga per kg (Rp)</label><input id="sp" inputMode="numeric" placeholder="boleh kosong" value={price} onChange={e => setPrice(e.target.value)} /></div>
        </div>
        <button className="full" onClick={save} disabled={busy}>{edit ? 'Simpan perubahan' : 'Simpan penjualan'}</button>
        {edit && <button className="full alt" onClick={reset}>Batal</button>}
      </div>
      <div className="card">
        <h2>Riwayat penjualan</h2>
        {rows.length === 0 && <p className="mu">Belum ada penjualan.</p>}
        {rows.map(r => (
          <div className="item" key={r.id}>
            <div><b>{r.buyer}</b>, {fmt(r.kg)} kg {G[r.grade]}{r.price_per_kg ? ', ' + rp(r.kg * r.price_per_kg) : ''}
              <div className="mu">{nice(r.sale_date)}{r.price_per_kg ? '. ' + rp(r.price_per_kg) + ' per kg' : ''}</div></div>
            {owner && <div className="acts">
              <button className="sm alt" onClick={() => startEdit(r)}>Ubah</button>
              {conf === r.id ? <button className="sm del" onClick={() => del(r.id)}>Yakin hapus?</button> : <button className="sm del" onClick={() => setConf(r.id)}>Hapus</button>}
            </div>}
          </div>
        ))}
      </div>
    </>
  )
}
