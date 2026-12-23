import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'
import { today, int, dec, fmt, nice, jam } from './lib'

const E0 = { bagus: '', sedang: '', rusak: '', kgB: '', kgS: '', note: '' }

export default function Entri({ owner }) {
  const [houses, setHouses] = useState([]), [house, setHouse] = useState(1), [date, setDate] = useState(today())
  const [f, setF] = useState(E0), [rows, setRows] = useState([]), [edit, setEdit] = useState(null)
  const [conf, setConf] = useState(null), [msg, setMsg] = useState(null), [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const { data } = await supabase.from('production_entries').select('*').eq('house_id', house).eq('entry_date', date).order('created_at')
    setRows(data || [])
  }, [house, date])
  useEffect(() => { supabase.from('houses').select('*').order('id').then(({ data }) => setHouses(data || [])) }, [])
  useEffect(() => { load() }, [load])

  const set = k => e => setF({ ...f, [k]: e.target.value })
  const total = int(f.bagus) + int(f.sedang) + int(f.rusak)
  const canEdit = r => owner || r.entry_date === today()
  const houseName = houses.find(h => h.id === house)?.name || ''

  async function save() {
    const p = { house_id: house, entry_date: date, qty_bagus: int(f.bagus), qty_sedang: int(f.sedang), qty_rusak: int(f.rusak), kg_bagus: dec(f.kgB), kg_sedang: dec(f.kgS), note: f.note.trim() || null }
    if (!total && !p.kg_bagus && !p.kg_sedang) return setMsg({ e: 1, t: 'Isi jumlah butir atau berat dulu.' })
    if (p.qty_bagus && !p.kg_bagus) return setMsg({ e: 1, t: 'Isi berat telur Bagus (kg) agar stok bertambah.' })
    if (p.qty_sedang && !p.kg_sedang) return setMsg({ e: 1, t: 'Isi berat telur Sedang (kg) agar stok bertambah.' })
    setBusy(true)
    const q = supabase.from('production_entries')
    const { error } = edit ? await q.update(p).eq('id', edit) : await q.insert(p)
    setBusy(false)
    if (error) return setMsg({ e: 1, t: 'Gagal menyimpan. Periksa sinyal lalu coba lagi.' })
    setF(E0); setEdit(null); setMsg({ t: 'Entri tersimpan.' }); load()
  }
  async function del(id) {
    const { error } = await supabase.from('production_entries').delete().eq('id', id)
    setConf(null); setMsg(error ? { e: 1, t: 'Gagal menghapus.' } : { t: 'Entri dihapus.' }); load()
  }
  function startEdit(r) {
    setEdit(r.id); setMsg(null); window.scrollTo(0, 0)
    setF({ bagus: r.qty_bagus || '', sedang: r.qty_sedang || '', rusak: r.qty_rusak || '', kgB: r.kg_bagus || '', kgS: r.kg_sedang || '', note: r.note || '' })
  }

  const tb = rows.reduce((t, r) => t + r.qty_bagus + r.qty_sedang + r.qty_rusak, 0)
  const kb = rows.reduce((t, r) => t + Number(r.kg_bagus), 0), ks = rows.reduce((t, r) => t + Number(r.kg_sedang), 0)
  return (
    <>
      {msg && <div className={'msg' + (msg.e ? ' err' : '')} role="status">{msg.t}</div>}
      <div className="card">
        <h2>{edit ? 'Ubah entri' : 'Entri telur baru'}</h2>
        <label>Kandang</label>
        <div className="seg">{houses.map(h => <button key={h.id} className={house === h.id ? 'on' : ''} onClick={() => { setHouse(h.id); setEdit(null) }}>{h.name}</button>)}</div>
        <label htmlFor="date">Tanggal</label>
        <input id="date" type="date" value={date} onChange={e => e.target.value && (setDate(e.target.value), setEdit(null))} />
        <label htmlFor="b">Jumlah butir Bagus</label><input id="b" inputMode="numeric" placeholder="0" value={f.bagus} onChange={set('bagus')} />
        <label htmlFor="s">Jumlah butir Sedang</label><input id="s" inputMode="numeric" placeholder="0" value={f.sedang} onChange={set('sedang')} />
        <label htmlFor="r">Jumlah butir Rusak/Pecah/Retak</label><input id="r" inputMode="numeric" placeholder="0" value={f.rusak} onChange={set('rusak')} />
        <p className="mu">Total butir: <span className="tot">{total}</span></p>
        <label htmlFor="kb">Berat telur Bagus (kg)</label><input id="kb" inputMode="decimal" placeholder="0" value={f.kgB} onChange={set('kgB')} />
        <label htmlFor="ks">Berat telur Sedang (kg)</label><input id="ks" inputMode="decimal" placeholder="0" value={f.kgS} onChange={set('kgS')} />
        <label htmlFor="n">Catatan (boleh kosong)</label><input id="n" value={f.note} onChange={set('note')} placeholder="Contoh: telur susulan sore" />
        <button className="full" onClick={save} disabled={busy}>{edit ? 'Simpan perubahan' : 'Simpan entri'}</button>
        {edit && <button className="full alt" onClick={() => { setEdit(null); setF(E0) }}>Batal</button>}
      </div>
      <div className="card">
        <h2>{houseName}, {nice(date)}</h2>
        {rows.length === 0 && <p className="mu">Belum ada entri. Telur yang terlewat bisa ditambahkan kapan saja lewat form di atas.</p>}
        {rows.map(r => (
          <div className="item" key={r.id}>
            <div><b>{r.qty_bagus + r.qty_sedang + r.qty_rusak} butir</b>, {fmt(r.kg_bagus)} kg bagus, {fmt(r.kg_sedang)} kg sedang
              <div className="mu">Bagus {r.qty_bagus}, Sedang {r.qty_sedang}, Rusak {r.qty_rusak}. {jam(r.created_at)}{r.edited_at ? ' (diubah)' : ''}{r.note ? '. ' + r.note : ''}</div></div>
            {canEdit(r) && <div className="acts">
              <button className="sm alt" onClick={() => startEdit(r)}>Ubah</button>
              {conf === r.id ? <button className="sm del" onClick={() => del(r.id)}>Yakin hapus?</button> : <button className="sm del" onClick={() => setConf(r.id)}>Hapus</button>}
            </div>}
          </div>
        ))}
        {rows.length > 0 && <div className="item"><b>Total hari ini</b><span className="tot">{tb} butir, {fmt(kb)} kg bagus, {fmt(ks)} kg sedang</span></div>}
      </div>
    </>
  )
}
