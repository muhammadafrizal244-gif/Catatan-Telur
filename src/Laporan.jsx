import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { today, shift, fmt, rp, nice, CATS } from './lib'
import { exportPdf } from './pdf'

const sum = (a, f) => a.reduce((t, x) => t + f(x), 0)
const CW = 320, CH = 150, CL = 30, CR = 6, CT = 8, CB = 20
const bold = s => s.split(/(Rp [\d.,]+|\d[\d.,]*(?:%| butir| kg)?)/g).map((p, i) => i % 2 ? <b key={i}>{p}</b> : p)

function Grid({ mx }) {
  return [0, .5, 1].map(f => { const y = CH - CB - f * (CH - CT - CB); return <g key={f}><line x1={CL} x2={CW - CR} y1={y} y2={y} style={{ stroke: 'var(--bd)' }} /><text x={CL - 4} y={y + 3} textAnchor="end" fontSize="9" style={{ fill: 'var(--mu)' }}>{Math.round(mx * f)}</text></g> })
}
function XL({ rows, bw }) {
  const k = Math.ceil(rows.length / 6)
  return rows.map((r, i) => i % k ? null : <text key={r.d} x={CL + i * bw + bw / 2} y={CH - 5} textAnchor="middle" fontSize="9" style={{ fill: 'var(--mu)' }}>{r.d.slice(8)}/{r.d.slice(5, 7)}</text>)
}
function Stack({ rows }) {
  const mx = Math.max(1, ...rows.map(r => r.tt)), bw = (CW - CL - CR) / rows.length, u = (CH - CT - CB) / mx
  return (<>
    <svg viewBox={`0 0 ${CW} ${CH}`} width="100%" role="img" aria-label="Grafik butir per hari"><Grid mx={mx} />
      {rows.map((r, i) => { let base = 0; return [['b', '--gr'], ['s', '--ac'], ['r', '--bad']].map(([k, c]) => { const h = r[k] * u, y = CH - CB - (base + r[k]) * u; base += r[k]; return h ? <rect key={r.d + k} x={CL + i * bw + bw * .15} y={y} width={bw * .7} height={h} style={{ fill: `var(${c})` }} /> : null }) })}
      <XL rows={rows} bw={bw} /></svg>
    <p className="mu legend"><span style={{ color: 'var(--gr)' }}>■</span> Bagus &nbsp;<span style={{ color: 'var(--ac)' }}>■</span> Sedang &nbsp;<span style={{ color: 'var(--bad)' }}>■</span> Rusak</p>
  </>)
}
function Chart({ rows, series, bar, label }) {
  const mx = Math.max(1, ...rows.flatMap(r => series.map(s => r[s.k]))), n = rows.length, bw = (CW - CL - CR) / n, u = (CH - CT - CB) / mx
  const X = i => CL + i * bw + bw / 2, Y = v => CH - CB - v * u
  return (
    <svg viewBox={`0 0 ${CW} ${CH}`} width="100%" role="img" aria-label={label}><Grid mx={mx} />
      {bar ? rows.map((r, i) => r[series[0].k] > 0 && <rect key={r.d} x={CL + i * bw + bw * .15} y={Y(r[series[0].k])} width={bw * .7} height={r[series[0].k] * u} style={{ fill: series[0].c }} />)
        : series.map(s => <g key={s.k}><polyline fill="none" strokeWidth="2.5" strokeLinejoin="round" style={{ stroke: s.c }} points={rows.map((r, i) => X(i) + ',' + Y(r[s.k])).join(' ')} />{n <= 31 && rows.map((r, i) => <circle key={r.d} cx={X(i)} cy={Y(r[s.k])} r="2.5" style={{ fill: s.c }} />)}</g>)}
      <XL rows={rows} bw={bw} /></svg>
  )
}
const Sec = ({ title, cls, children }) => <details className={'card ' + (cls || '')} open><summary>{cls ? <span>{title}</span> : title}</summary>{children}</details>

export default function Laporan() {
  const [from, setFrom] = useState(shift(today(), -6)), [to, setTo] = useState(today()), [D, setD] = useState(null), [pb, setPb] = useState(false), [perr, setPerr] = useState(false)
  const f = from <= to ? from : to, t = from <= to ? to : from

  useEffect(() => {
    let live = true; setD(null)
    ;(async () => {
      const [h, e, s, x, k] = await Promise.all([
        supabase.from('houses').select('*').order('id'),
        supabase.from('production_entries').select('*').gte('entry_date', f),
        supabase.from('sales').select('*').gte('sale_date', f),
        supabase.from('expenses').select('*').gte('expense_date', f).lte('expense_date', t),
        supabase.from('stock').select('*'),
      ])
      if (live) setD({ houses: h.data || [], ent: e.data || [], sales: s.data || [], exp: x.data || [], stock: Object.fromEntries((k.data || []).map(r => [r.grade, Number(r.kg)])) })
    })()
    return () => { live = false }
  }, [f, t])

  const range = n => { setTo(today()); setFrom(shift(today(), -(n - 1))) }
  const picker = (
    <div className="card"><h2>Periode laporan</h2>
      <div className="row">
        <div><label htmlFor="rf">Dari</label><input id="rf" type="date" value={f} onChange={e => e.target.value && setFrom(e.target.value)} /></div>
        <div><label htmlFor="rt">Sampai</label><input id="rt" type="date" value={t} onChange={e => e.target.value && setTo(e.target.value)} /></div>
      </div>
      <div className="chips"><button className="sm alt" onClick={() => range(7)}>7 hari</button><button className="sm alt" onClick={() => range(30)}>30 hari</button>
        <button className="sm alt" onClick={() => { setTo(today()); setFrom(today().slice(0, 8) + '01') }}>Bulan ini</button></div>
    </div>
  )
  if (!D) return <>{picker}<p className="mu">Memuat...</p></>

  const days = []; for (let d = f; d <= t && days.length < 93; d = shift(d, 1)) days.push(d)
  const rowsOf = id => days.map(d => {
    const a = D.ent.filter(e => e.house_id === id && e.entry_date === d), b = sum(a, e => e.qty_bagus), s = sum(a, e => e.qty_sedang), r = sum(a, e => e.qty_rusak)
    return { d, b, s, r, tt: b + s + r, kg: sum(a, e => +e.kg_bagus), kgS: sum(a, e => +e.kg_sedang) }
  })
  const R = D.houses.map(h => ({ h, rows: rowsOf(h.id) }))
  const SL = D.sales.filter(x => x.sale_date <= t), slG = g => SL.filter(x => x.grade === g)
  const stockEnd = (d, g) => (D.stock[g] || 0) - sum(D.ent.filter(e => e.entry_date > d), e => +e['kg_' + g]) + sum(D.sales.filter(x => x.sale_date > d && x.grade === g), x => +x.kg)
  const rev = sum(SL, x => x.kg * (x.price_per_kg || 0)), cost = sum(D.exp, x => x.amount), net = rev - cost
  const cs = k => sum(D.exp.filter(x => x.category === k), x => +x.amount), mxc = Math.max(1, ...Object.keys(CATS).map(cs))
  const T = (rows, k) => sum(rows, r => r[k])

  const lines = [
    'Laporan ini merangkum catatan telur harian pada periode terpilih. Jumlah butir (Bagus, Sedang, Rusak/Pecah/Retak) dipakai untuk memantau kondisi ayam. Berat (kg) telur Bagus dan Sedang masuk ke stok masing-masing. Stok = berat masuk dikurangi berat terjual. % Bagus adalah porsi telur Bagus dari semua telur yang dihasilkan.',
    ...R.map(({ h, rows }) => { const tt = T(rows, 'tt'); return `${h.name}: ${tt} butir pada periode ini, ${tt ? Math.round(T(rows, 'b') / tt * 100) : 0}% Bagus. Berat telur Bagus ${fmt(T(rows, 'kg'))} kg dan Sedang ${fmt(T(rows, 'kgS'))} kg.` }),
    `Penjualan: telur Bagus ${fmt(sum(slG('bagus'), x => +x.kg))} kg, telur Sedang ${fmt(sum(slG('sedang'), x => +x.kg))} kg, pendapatan ${rp(rev)} (hanya penjualan yang diisi harganya). Stok saat ini: Bagus ${fmt(D.stock.bagus || 0)} kg, Sedang ${fmt(D.stock.sedang || 0)} kg.`,
    `Biaya pada periode ini: ${rp(cost)} (pakan ${rp(cs('pakan'))}, obat ${rp(cs('obat'))}, gaji pekerja ${rp(cs('gaji'))}, lainnya ${rp(cs('lain'))}). ${net >= 0 ? 'Laba' : 'Rugi'} sementara ${rp(Math.abs(net))} (pendapatan penjualan dikurangi biaya).`,
    'Jika % Bagus turun atau jumlah butir Rusak naik dari hari ke hari, periksa pakan, air minum, dan kondisi ayam di kandang tersebut.',
  ]
  const cmp = R.length >= 2 ? days.map((d, i) => ({ d, a: R[0].rows[i].tt, b: R[1].rows[i].tt })) : null

  return (<>
    {picker}
    {perr && <div className="msg err" role="status">Gagal membuat PDF. Coba lagi.</div>}
    <button className="full" disabled={pb} onClick={async () => { setPb(true); setPerr(false); try { await exportPdf({ f, t, R, lines, SL, exp: D.exp, D, rev, cost, net }) } catch { setPerr(true) } setPb(false) }}>{pb ? 'Membuat PDF...' : 'Unduh PDF untuk dicetak'}</button>
    <div style={{ height: 14 }} />
    <Sec title="Penjelasan singkat">{lines.map((p, i) => <p key={i} style={{ margin: '0 0 8px' }}>{bold(p)}</p>)}</Sec>
    {cmp && <Sec title="Perbandingan kandang">
      <Chart rows={cmp} series={[{ k: 'a', c: 'var(--gr)' }, { k: 'b', c: '#3b7dd8' }]} label="Perbandingan total butir kedua kandang" />
      <p className="mu legend"><span style={{ color: 'var(--gr)' }}>■</span> {R[0].h.name} &nbsp;<span style={{ color: '#3b7dd8' }}>■</span> {R[1].h.name} &nbsp;(total butir per hari)</p>
    </Sec>}
    {R.map(({ h, rows }) => {
      const tt = T(rows, 'tt'), act = rows.filter(r => r.tt).length
      return (
        <Sec key={h.id} title={h.name}>
          <Stack rows={rows} />
          <div className="scroll"><table>
            <thead><tr><th>Tanggal</th><th>Bagus</th><th>Sedang</th><th>Rusak</th><th>Total</th><th>% Bagus</th><th>Kg Bagus</th><th>Kg Sedang</th></tr></thead>
            <tbody>{rows.map(r => <tr key={r.d}><td>{nice(r.d)}</td><td>{r.b}</td><td>{r.s}</td><td>{r.r}</td><td>{r.tt}</td><td>{r.tt ? Math.round(r.b / r.tt * 100) : 0}%<div className="bar"><i style={{ width: (r.tt ? Math.round(r.b / r.tt * 100) : 0) + '%' }} /></div></td><td>{fmt(r.kg)}</td><td>{fmt(r.kgS)}</td></tr>)}</tbody>
            <tfoot><tr><th>Total</th><th>{T(rows, 'b')}</th><th>{T(rows, 's')}</th><th>{T(rows, 'r')}</th><th>{tt}</th><th>{tt ? Math.round(T(rows, 'b') / tt * 100) : 0}%</th><th>{fmt(T(rows, 'kg'))}</th><th>{fmt(T(rows, 'kgS'))}</th></tr></tfoot>
          </table></div>
          <p className="mu">Rata-rata {act ? Math.round(tt / act) : 0} butir per hari ({act} hari ada entri). Jumlah dalam butir, semua kualitas.</p>
        </Sec>)
    })}
    {['bagus', 'sedang'].map(g => {
      const c = g === 'bagus' ? 'var(--gr)' : 'var(--ac)', rows = days.map(d => ({ d, kg: sum(slG(g).filter(x => x.sale_date === d), x => +x.kg), st: stockEnd(d, g) }))
      return (
        <Sec key={g} cls={'g g-' + g} title={<>Telur {g === 'bagus' ? 'Bagus' : 'Sedang'} <small>penjualan dan stok</small></>}>
          <p className="mu cap">Terjual per hari (kg)</p><Chart rows={rows} series={[{ k: 'kg', c }]} bar label="Terjual per hari" />
          <p className="mu cap">Stok akhir hari (kg)</p><Chart rows={rows} series={[{ k: 'st', c }]} label="Stok akhir hari" />
          <div className="item"><span>Terjual</span><b>{fmt(sum(slG(g), x => +x.kg))} kg</b></div>
          <div className="item"><span>Pendapatan (yang ada harganya)</span><b>{rp(sum(slG(g), x => x.kg * (x.price_per_kg || 0)))}</b></div>
          <div className="item"><span>Stok saat ini</span><b>{fmt(D.stock[g] || 0)} kg</b></div>
        </Sec>)
    })}
    <Sec title="Biaya dan laba">
      {Object.entries(CATS).map(([k, n]) => <div className="item blk" key={k}><div className="between"><span>{n}</span><b>{rp(cs(k))}</b></div><div className="bar"><i style={{ width: Math.round(cs(k) / mxc * 100) + '%', background: 'var(--bad)' }} /></div></div>)}
      <div className="item"><span>Total biaya</span><b className="bad">{rp(cost)}</b></div>
      <div className="item"><span>Pendapatan penjualan</span><b>{rp(rev)}</b></div>
      <div className="item"><b>{net >= 0 ? 'Laba' : 'Rugi'}</b><b className={net >= 0 ? 'g' : 'bad'} style={{ fontSize: 20 }}>{rp(Math.abs(net))}</b></div>
      <p className="mu">Laba = pendapatan penjualan dikurangi biaya pada periode ini. Hanya penjualan yang diisi harganya yang dihitung.</p>
    </Sec>
  </>)
}
