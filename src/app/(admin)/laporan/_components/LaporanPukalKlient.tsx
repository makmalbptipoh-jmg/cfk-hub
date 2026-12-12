'use client'

import { useState } from 'react'
import { Download } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { toast } from '@/lib/stores/toast-store'

// Satu butang: laporan tahunan SEMUA pelajar aktif dalam satu PDF
export function LaporanPukalKlient() {
  const tahunIni = new Date().getFullYear()
  const [tahun, setTahun] = useState(tahunIni)
  const [progres, setProgres] = useState<string | null>(null)

  const muatTurun = async () => {
    setProgres('Memulakan...')
    try {
      const { janaDataLaporanPukal } = await import('@/lib/laporanPukal')
      const { laporan, ringkasan } = await janaDataLaporanPukal(createClient(), tahun, setProgres)
      if (laporan.length === 0) {
        toast.error('Tiada pelajar aktif.')
        return
      }
      setProgres(`Menjana PDF ${laporan.length} pelajar — mungkin ambil masa seminit...`)
      const { pdf } = await import('@react-pdf/renderer')
      const { LaporanPukalPDF } = await import('@/components/pdf/LaporanPukalPDF')
      const blob = await pdf(<LaporanPukalPDF tahun={tahun} laporan={laporan} ringkasan={ringkasan} />).toBlob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `Laporan_Tahunan_Pelajar_Aktif_${tahun}.pdf`
      a.click()
      URL.revokeObjectURL(url)
      toast.success(`Laporan ${laporan.length} pelajar dimuat turun — semak folder Downloads.`)
    } catch (e) {
      console.error(e)
      toast.error('Gagal jana laporan pukal. Sila cuba lagi.')
    } finally {
      setProgres(null)
    }
  }

  const sibuk = progres !== null

  return (
    <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '20px', padding: '24px', marginBottom: '24px' }}>
      <h2 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text)', marginBottom: '4px' }}>
        Laporan Tahunan Semua Pelajar Aktif
      </h2>
      <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginBottom: '16px' }}>
        Satu PDF: halaman ringkasan semua pelajar, diikuti laporan penuh setiap pelajar (kehadiran ikut bulan, yuran, silibus, pertandingan).
      </p>
      <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
        <select
          value={tahun}
          onChange={(e) => setTahun(parseInt(e.target.value))}
          disabled={sibuk}
          aria-label="Tahun laporan"
          style={{
            padding: '10px 14px', border: '1.5px solid var(--border)', borderRadius: '12px',
            fontSize: '13.5px', color: 'var(--text)', background: 'var(--card)', fontFamily: 'inherit',
          }}
        >
          {[tahunIni, tahunIni - 1, tahunIni - 2].map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <button
          onClick={muatTurun}
          disabled={sibuk}
          style={{
            padding: '11px 24px', border: 'none', borderRadius: '12px',
            background: sibuk ? '#94A3B8' : 'var(--primary)', color: '#FFFFFF',
            fontSize: '13.5px', fontWeight: 700, fontFamily: 'inherit',
            cursor: sibuk ? 'wait' : 'pointer', display: 'flex', alignItems: 'center', gap: '8px',
          }}
        >
          <Download size={15} />
          {sibuk ? 'Sedang menjana...' : `Muat Turun Laporan ${tahun} (PDF)`}
        </button>
      </div>
      {progres && (
        <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '10px' }}>{progres}</p>
      )}
    </div>
  )
}
