'use client'

import { useState } from 'react'
import { Download, FolderArchive } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { toast } from '@/lib/stores/toast-store'

const namaFailSelamat = (s: string) => s.replace(/[\\/:*?"<>|]/g, '-').trim()

function muatTurunBlob(blob: Blob, nama: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nama
  a.click()
  URL.revokeObjectURL(url)
}

// Laporan tahunan SEMUA pelajar aktif — satu PDF gabungan, atau ZIP berisi
// satu PDF setiap pelajar (folder ikut cawangan)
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
      muatTurunBlob(blob, `Laporan_Tahunan_Pelajar_Aktif_${tahun}.pdf`)
      toast.success(`Laporan ${laporan.length} pelajar dimuat turun — semak folder Downloads.`)
    } catch (e) {
      console.error(e)
      toast.error('Gagal jana laporan pukal. Sila cuba lagi.')
    } finally {
      setProgres(null)
    }
  }

  // ZIP: "00 Ringkasan {tahun}.pdf" + {cawangan}/{nama}.pdf setiap pelajar
  const muatTurunAsing = async () => {
    setProgres('Memulakan...')
    try {
      const { janaDataLaporanPukal } = await import('@/lib/laporanPukal')
      const { laporan, ringkasan } = await janaDataLaporanPukal(createClient(), tahun, setProgres)
      if (laporan.length === 0) {
        toast.error('Tiada pelajar aktif.')
        return
      }
      const { pdf } = await import('@react-pdf/renderer')
      const { LaporanPDF } = await import('@/components/pdf/LaporanPDF')
      const { LaporanPukalPDF } = await import('@/components/pdf/LaporanPukalPDF')
      const { zip } = await import('fflate')

      const bait = async (b: Blob) => new Uint8Array(await b.arrayBuffer())
      // PDF sudah dimampat — simpan tanpa mampatan semula (level 0) supaya pantas
      const fail: Record<string, [Uint8Array, { level: 0 }]> = {}
      fail[`00 Ringkasan ${tahun}.pdf`] = [
        await bait(await pdf(<LaporanPukalPDF tahun={tahun} laporan={[]} ringkasan={ringkasan} />).toBlob()),
        { level: 0 },
      ]

      for (let i = 0; i < laporan.length; i++) {
        const l = laporan[i]
        setProgres(`Menjana PDF ${i + 1}/${laporan.length} pelajar...`)
        // Pelajar sama nama dalam cawangan sama → " (2)", " (3)"
        const asas = `${namaFailSelamat(l.cawangan)}/${namaFailSelamat(l.nama_pelajar)}`
        let laluan = `${asas}.pdf`
        for (let n = 2; fail[laluan]; n++) laluan = `${asas} (${n}).pdf`
        fail[laluan] = [await bait(await pdf(<LaporanPDF {...l} />).toBlob()), { level: 0 }]
      }

      setProgres('Membungkus fail ZIP...')
      const hasil = await new Promise<Uint8Array>((lulus, gagal) =>
        zip(fail, (err, data) => (err ? gagal(err) : lulus(data))))
      muatTurunBlob(new Blob([hasil as BlobPart], { type: 'application/zip' }), `Laporan_Pelajar_${tahun}.zip`)
      toast.success(`${laporan.length} laporan pelajar dimuat turun (ZIP) — semak folder Downloads.`)
    } catch (e) {
      console.error(e)
      toast.error('Gagal jana laporan berasingan. Sila cuba lagi.')
    } finally {
      setProgres(null)
    }
  }

  const sibuk = progres !== null

  const gayaButang = (utama: boolean) => ({
    padding: '11px 20px', borderRadius: '12px',
    border: utama ? 'none' : '1.5px solid var(--primary)',
    background: sibuk ? '#94A3B8' : utama ? 'var(--primary)' : 'var(--card)',
    color: sibuk || utama ? '#FFFFFF' : 'var(--primary)',
    fontSize: '13.5px', fontWeight: 700, fontFamily: 'inherit',
    cursor: sibuk ? 'wait' : 'pointer', display: 'flex', alignItems: 'center', gap: '8px',
  })

  return (
    <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '20px', padding: '24px', marginBottom: '24px' }}>
      <h2 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text)', marginBottom: '4px' }}>
        Laporan Tahunan Semua Pelajar Aktif
      </h2>
      <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginBottom: '16px' }}>
        Muat turun satu PDF gabungan, atau satu PDF berasingan setiap pelajar (fail ZIP, folder ikut cawangan).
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
        <button onClick={muatTurun} disabled={sibuk} style={gayaButang(true)}>
          <Download size={15} />
          {`Muat Turun Laporan ${tahun} (PDF)`}
        </button>
        <button onClick={muatTurunAsing} disabled={sibuk} style={gayaButang(false)}>
          <FolderArchive size={15} />
          PDF Berasingan Setiap Pelajar (ZIP)
        </button>
      </div>
      {progres && (
        <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '10px' }}>{progres}</p>
      )}
    </div>
  )
}
