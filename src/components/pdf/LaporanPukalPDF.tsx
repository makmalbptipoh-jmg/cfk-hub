import { Document, Page, Text, View, Image, StyleSheet } from '@react-pdf/renderer'
import { LOGO_CFK } from './logoCfk'
import { HalamanLaporan, type PropsLaporanPDF } from './LaporanPDF'
import type { BarisRingkasanPukal } from '@/lib/laporanPukal'

const s = StyleSheet.create({
  page: { fontFamily: 'Helvetica', fontSize: 9, padding: '40px 48px', color: '#0F172A', backgroundColor: '#FFFFFF' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start',
    marginBottom: 16, paddingBottom: 14, borderBottom: '2px solid #1E293B',
  },
  th: { fontSize: 7.5, fontFamily: 'Helvetica-Bold', color: '#FFFFFF', textTransform: 'uppercase' },
  row: { flexDirection: 'row', padding: '5px 8px', borderBottom: '1px solid #E2E8F0' },
  cBil: { width: '6%' },
  cNama: { width: '34%' },
  cCaw: { width: '18%' },
  cNom: { width: '9%', textAlign: 'center' },
  cPct: { width: '10%', textAlign: 'center' },
  cYuran: { flex: 1, textAlign: 'center' },
})

type Props = {
  tahun: number
  laporan: PropsLaporanPDF[]
  ringkasan: BarisRingkasanPukal[]
}

// Laporan tahunan SEMUA pelajar aktif dalam satu PDF: muka ringkasan
// (indeks semua pelajar) diikuti laporan penuh setiap pelajar
export function LaporanPukalPDF({ tahun, laporan, ringkasan }: Props) {
  return (
    <Document title={`Laporan Tahunan Pelajar Aktif — ${tahun}`} author="CFK HUB">
      <Page size="A4" style={s.page}>
        <View style={s.header}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Image src={LOGO_CFK} style={{ height: 42, width: 52 }} />
            <View>
              <Text style={{ fontSize: 15, fontFamily: 'Helvetica-Bold', color: '#1E293B' }}>CFK HUB</Text>
              <Text style={{ fontSize: 8, color: '#64748B', marginTop: 2 }}>Catur Untuk Kanak-Kanak</Text>
            </View>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ fontSize: 14, fontFamily: 'Helvetica-Bold', color: '#1E293B', marginBottom: 4 }}>Laporan Tahunan Pelajar</Text>
            <Text style={{ fontSize: 10, color: '#64748B' }}>Tahun {tahun} · {ringkasan.length} pelajar aktif</Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', backgroundColor: '#1E293B', padding: '6px 8px', borderRadius: '4px 4px 0 0' }} fixed>
          <Text style={[s.th, s.cBil]}>Bil</Text>
          <Text style={[s.th, s.cNama]}>Nama</Text>
          <Text style={[s.th, s.cCaw]}>Cawangan</Text>
          <Text style={[s.th, s.cNom]}>Hadir</Text>
          <Text style={[s.th, s.cNom]}>T.Hadir</Text>
          <Text style={[s.th, s.cNom]}>Cuti</Text>
          <Text style={[s.th, s.cPct]}>%</Text>
          <Text style={[s.th, s.cYuran]}>Yuran Tertunggak</Text>
        </View>
        {ringkasan.map((r, i) => (
          <View key={i} style={[s.row, i % 2 === 1 ? { backgroundColor: '#F8FAFC' } : {}]} wrap={false}>
            <Text style={s.cBil}>{i + 1}</Text>
            <Text style={[s.cNama, { fontFamily: 'Helvetica-Bold' }]}>{r.nama}</Text>
            <Text style={[s.cCaw, { color: '#475569' }]}>{r.cawangan}</Text>
            <Text style={[s.cNom, { color: '#166534' }]}>{r.hadir}</Text>
            <Text style={[s.cNom, { color: '#9F1239' }]}>{r.tidakHadir}</Text>
            <Text style={[s.cNom, { color: '#92400E' }]}>{r.cuti}</Text>
            <Text style={[s.cPct, {
              fontFamily: 'Helvetica-Bold',
              color: r.hadir + r.tidakHadir + r.cuti === 0 ? '#94A3B8' : r.peratus < 50 ? '#B91C1C' : r.peratus < 75 ? '#B45309' : '#166534',
            }]}>
              {r.hadir + r.tidakHadir + r.cuti === 0 ? '-' : `${r.peratus}%`}
            </Text>
            <Text style={[s.cYuran, { fontFamily: 'Helvetica-Bold', color: r.bulanTertunggak > 0 ? '#C2410C' : '#94A3B8' }]}>
              {r.bulanTertunggak > 0 ? `${r.bulanTertunggak} bulan` : '-'}
            </Text>
          </View>
        ))}

        <Text style={{ fontSize: 8, color: '#94A3B8', marginTop: 12 }}>
          Dijana oleh CFK HUB pada {new Date().toLocaleDateString('ms-MY')}. Laporan penuh setiap pelajar di halaman berikutnya.
        </Text>
      </Page>

      {laporan.map((l, i) => <HalamanLaporan key={i} {...l} />)}
    </Document>
  )
}
