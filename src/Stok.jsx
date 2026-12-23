import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { fmt, nice } from './lib'

const G = { bagus: 'Bagus', sedang: 'Sedang' }

export default function Stok() {
  const [stock, setStock] = useState(null), [mv, setMv] = useState([])
  useEffect(() => {
    (async () => {
      const [s, e, l, h] = await Promise.all([
        supabase.from('stock').select('*'),
        supabase.from('production_entries').select('entry_date,house_id,kg_bagus,kg_sedang,created_at').order('created_at', { ascending: false }).limit(20),
        supabase.from('sales').select('sale_date,buyer,grade,kg,created_at').order('created_at', { ascending: false }).limit(20),
        supabase.from('houses').select('*'),
      ])
      setStock(Object.fromEntries((s.data || []).map(x => [x.grade, Number(x.kg)])))
      const hn = Object.fromEntries((h.data || []).map(x => [x.id, x.name]))
      const items = []
      ;(e.data || []).forEach(r => ['bagus', 'sedang'].forEach(g => { const kg = Number(r['kg_' + g]); if (kg > 0) items.push({ d: r.entry_date, ts: r.created_at, t: `Masuk ${G[g]}, ${hn[r.house_id] || ''}`, kg, in: true }) }))
      ;(l.data || []).forEach(r => items.push({ d: r.sale_date, ts: r.created_at, t: `Jual ${G[r.grade]} ke ${r.buyer}`, kg: Number(r.kg), in: false }))
      items.sort((a, b) => b.d.localeCompare(a.d) || b.ts.localeCompare(a.ts))
      setMv(items.slice(0, 12))
    })()
  }, [])

  if (!stock) return <p className="mu">Memuat...</p>
  return (
    <>
      <div className="row">
        {['bagus', 'sedang'].map(g => (
          <div key={g} className={'card ' + (g === 'bagus' ? 'bt-b' : 'bt-s')}>
            <p className="mu" style={{ margin: 0 }}>Stok telur {G[g]}</p>
            <div className={'big ' + (g === 'bagus' ? 'g' : 'gy')}>{fmt(stock[g] || 0)} kg</div>
          </div>
        ))}
      </div>
      <div className="card">
        <h2>Riwayat stok</h2>
        {mv.length === 0 && <p className="mu">Belum ada data.</p>}
        {mv.map((m, i) => (
          <div className="item" key={i}>
            <div>{m.t}<div className="mu">{nice(m.d)}</div></div>
            <b style={{ color: m.in ? 'var(--gr)' : 'var(--bad)' }}>{m.in ? '+' : '-'}{fmt(m.kg)} kg</b>
          </div>
        ))}
      </div>
    </>
  )
}
