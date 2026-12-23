import { fmt, rp, nice, today, CATS } from './lib'

const sum = (a, f) => a.reduce((t, x) => t + f(x), 0)
const G = { bagus: 'Bagus', sedang: 'Sedang' }

export async function exportPdf({ f, t, R, lines, SL, exp, D, rev, cost, net }) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ unit: 'pt', format: 'a4' }), W = doc.internal.pageSize.getWidth() - 80
  let y = 44
  doc.setFontSize(17); doc.text('Laporan Telur', 40, y); y += 18
  doc.setFontSize(10); doc.text(`Periode: ${nice(f)} sampai ${nice(t)}. Dicetak: ${nice(today())}.`, 40, y); y += 20

  // Kesimpulan: key numbers highlighted in colored boxes
  const all = R.flatMap(r => r.rows), TT = sum(all, x => x.tt), TB = sum(all, x => x.b)
  const pc = rows => { const q = sum(rows, x => x.tt); return q ? Math.round(sum(rows, x => x.b) / q * 100) + '%' : '-' }
  const GR = [226, 240, 232], YL = [253, 243, 205], GY = [236, 236, 236], RD = [250, 222, 220]
  const K = [
    ['Total butir', String(TT), GR], ['% Bagus (semua kandang)', TT ? Math.round(TB / TT * 100) + '%' : '-', GR],
    ...R.slice(0, 2).map(r => ['% Bagus ' + r.h.name, pc(r.rows), GR]),
    ['Stok Bagus saat ini', fmt(D.stock.bagus || 0) + ' kg', GR], ['Stok Sedang saat ini', fmt(D.stock.sedang || 0) + ' kg', YL],
    ['Terjual pada periode', fmt(sum(SL, x => +x.kg)) + ' kg', YL], ['Pendapatan', rp(rev), GY],
    ['Total biaya', rp(cost), RD], [(net >= 0 ? 'Laba' : 'Rugi') + ' (pendapatan - biaya)', rp(Math.abs(net)), net >= 0 ? GR : RD],
  ]
  doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.text('Kesimpulan periode: angka kunci', 40, y); doc.setFont('helvetica', 'normal'); y += 8
  const bw = (W - 24) / 4; let kx = 40
  K.forEach((k, i) => {
    if (i && i % 4 === 0) { y += 52; kx = 40 }
    doc.setFillColor(...k[2]); doc.roundedRect(kx, y, bw, 44, 4, 4, 'F')
    doc.setTextColor(70); doc.setFontSize(7.5); doc.text(doc.splitTextToSize(k[0], bw - 10), kx + 6, y + 12)
    doc.setTextColor(20); doc.setFontSize(12.5); doc.setFont('helvetica', 'bold'); doc.text(k[1], kx + 6, y + 35); doc.setFont('helvetica', 'normal')
    kx += bw + 8
  })
  y += 66; doc.setTextColor(0)

  doc.setFontSize(11); doc.text('Penjelasan singkat', 40, y); y += 14; doc.setFontSize(9.5)
  lines.forEach(p => { const l = doc.splitTextToSize(p, W); doc.text(l, 40, y); y += l.length * 12 + 6 })

  const base = { styles: { fontSize: 8 }, margin: { left: 40, right: 40 } }
  R.forEach(({ h, rows }) => {
    const T = k => sum(rows, r => r[k]), pct = (b, tt) => (tt ? Math.round(b / tt * 100) : 0) + '%'
    autoTable(doc, { ...base, startY: y + 4, headStyles: { fillColor: [47, 107, 79] },
      head: [[h.name, 'Bagus', 'Sedang', 'Rusak', 'Total', '% Bagus', 'Kg Bagus', 'Kg Sedang']],
      body: [...rows.map(r => [nice(r.d), r.b, r.s, r.r, r.tt, pct(r.b, r.tt), fmt(r.kg), fmt(r.kgS)]),
        ['Total', T('b'), T('s'), T('r'), T('tt'), pct(T('b'), T('tt')), fmt(T('kg')), fmt(T('kgS'))]] })
    y = doc.lastAutoTable.finalY + 14
  })
  const sl = [...SL].sort((a, b) => a.sale_date.localeCompare(b.sale_date))
  autoTable(doc, { ...base, startY: y + 4, headStyles: { fillColor: [168, 117, 0] }, head: [['Penjualan', 'Pembeli', 'Jenis', 'Kg', 'Harga per kg', 'Jumlah']],
    body: sl.length ? sl.map(x => [nice(x.sale_date), x.buyer, G[x.grade], fmt(x.kg), x.price_per_kg ? rp(x.price_per_kg) : '-', x.price_per_kg ? rp(x.kg * x.price_per_kg) : '-']) : [['Tidak ada penjualan pada periode ini', '', '', '', '', '']] })
  y = doc.lastAutoTable.finalY + 14
  const ex = [...exp].sort((a, b) => a.expense_date.localeCompare(b.expense_date))
  autoTable(doc, { ...base, startY: y, headStyles: { fillColor: [179, 57, 47] }, head: [['Biaya', 'Jenis', 'Catatan', 'Jumlah']],
    body: ex.length ? [...ex.map(x => [nice(x.expense_date), CATS[x.category], x.note || '-', rp(x.amount)]), ['Total', '', '', rp(cost)]] : [['Tidak ada biaya pada periode ini', '', '', '']] })
  y = doc.lastAutoTable.finalY + 14
  autoTable(doc, { ...base, startY: y, styles: { fontSize: 9 }, headStyles: { fillColor: [60, 60, 60] }, head: [['Stok saat ini', 'Jumlah']],
    body: [['Telur Bagus', fmt(D.stock.bagus || 0) + ' kg'], ['Telur Sedang', fmt(D.stock.sedang || 0) + ' kg']] })
  doc.save(`laporan-telur-${f}-sd-${t}.pdf`)
}
