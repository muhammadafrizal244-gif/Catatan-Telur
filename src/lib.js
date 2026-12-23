export const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' })
export const int = v => Math.max(0, parseInt(String(v).replace(/\D/g, ''), 10) || 0)
export const dec = v => { const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) || n < 0 ? 0 : n }
export const fmt = n => (Math.round(n * 100) / 100).toLocaleString('id-ID')
export const rp = n => 'Rp ' + Math.round(n).toLocaleString('id-ID')
export const nice = d => new Date(d + 'T00:00').toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' })
export const jam = t => new Date(t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })
export const shift = (d, n) => { const x = new Date(d + 'T00:00'); x.setDate(x.getDate() + n); return x.toLocaleDateString('sv-SE') }
export const CATS = { pakan: 'Pakan', obat: 'Obat', gaji: 'Gaji pekerja', lain: 'Lainnya' }
