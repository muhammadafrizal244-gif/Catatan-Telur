import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'
import { today, int, rp, nice, CATS } from './lib'

export default function Biaya() {
  const [cat, setCat] = useState('pakan'), [date, setDate] = useState(today()), [amt, setAmt] = useState(''), [note, setNote] = useState('')
  const [rows, setRows] = useState([]), [month, setMonth] = useState(0), [edit, setEdit] = useState(null), [conf, setConf] = useState(null)
  const [msg, setMsg] = useState(null), [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const m = today().slice(0, 7) + '-01'
    const [a, b] = await Promise.all([
      supabase.from('expenses').select('*').order('expense_date', { ascending: false }).order('created_at', { ascending: false }).limit(30),
      supabase.from('expenses').select('amount').gte('expense_date', m),
    ])
    setRows(a.data || []); setMonth((b.data || []).reduce((t, x) => t + Number(x.amount), 0))
  }, [])
  useEffect(() => { load() }, [load])

  const reset = () => { setEdit(null); setAmt(''); setNote('') }
  async function save() {
    const p = { expense_date: date, category: cat, amount: int(amt), note: note.trim() || null }
    if (!p.amount) return setMsg({ e: 1, t: 'Isi jumlah biaya (Rp).' })
    setBusy(true)
    const q = supabase.from('expenses')
    const { error } = edit ? await q.update(p).eq('id', edit) : await q.insert(p)
    setBusy(false)
    if (error) return setMsg({ e: 1, t: 'Gagal menyimpan. Periksa sinyal lalu coba lagi.' })
    reset(); setMsg({ t: 'Biaya tersimpan.' }); load()
  }
  async function del(id) {
    const { error } = await supabase.from('expenses').delete().eq('id', id)
    setConf(null); setMsg(error ? { e: 1, t: 'Gagal menghapus.' } : { t: 'Biaya dihapus.' }); load()
  }
  function startEdit(r) { setEdit(r.id); setCat(r.category); setDate(r.expense_date); setAmt(String(r.amount)); setNote(r.note || ''); setMsg(null); window.scrollTo(0, 0) }

  return (
    <>
      {msg && <div className={'msg' + (msg.e ? ' err' : '')} role="status">{msg.t}</div>}
      <div className="card"><p className="mu" style={{ margin: 0 }}>Total biaya bulan ini</p><div className="big bad">{rp(month)}</div></div>
      <div className="card">
        <h2>{edit ? 'Ubah biaya' : 'Catat biaya'}</h2>
        <label>Jenis biaya</label>
        <div className="seg">{Object.entries(CATS).map(([k, n]) => <button key={k} className={cat === k ? 'on' : ''} onClick={() => setCat(k)}>{n}</button>)}</div>
        <label htmlFor="ed">Tanggal</label><input id="ed" type="date" value={date} onChange={e => e.target.value && setDate(e.target.value)} />
        <label htmlFor="ea">Jumlah (Rp)</label><input id="ea" inputMode="numeric" placeholder="0" value={amt} onChange={e => setAmt(e.target.value)} />
        <label htmlFor="en">Catatan (boleh kosong)</label><input id="en" value={note} onChange={e => setNote(e.target.value)} placeholder="Contoh: pakan 20 karung" />
        <button className="full" onClick={save} disabled={busy}>{edit ? 'Simpan perubahan' : 'Simpan biaya'}</button>
        {edit && <button className="full alt" onClick={reset}>Batal</button>}
      </div>
      <div className="card">
        <h2>Riwayat biaya</h2>
        {rows.length === 0 && <p className="mu">Belum ada biaya.</p>}
        {rows.map(r => (
          <div className="item" key={r.id}>
            <div><b>{CATS[r.category]}</b>, {rp(r.amount)}<div className="mu">{nice(r.expense_date)}{r.note ? '. ' + r.note : ''}</div></div>
            <div className="acts">
              <button className="sm alt" onClick={() => startEdit(r)}>Ubah</button>
              {conf === r.id ? <button className="sm del" onClick={() => del(r.id)}>Yakin hapus?</button> : <button className="sm del" onClick={() => setConf(r.id)}>Hapus</button>}
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
