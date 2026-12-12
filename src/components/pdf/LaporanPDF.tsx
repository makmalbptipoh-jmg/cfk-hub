import { Document, Page, Text, View, Image, StyleSheet, Svg, Line, Polyline, Circle, G } from '@react-pdf/renderer'
import { LOGO_CFK } from './logoCfk'
import { formatMata } from '@/lib/pertandingan'

const s = StyleSheet.create({
  page: {
    fontFamily: 'Helvetica',
    fontSize: 10,
    padding: '40px 48px',
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
    paddingBottom: 14,
    borderBottom: '2px solid #1E293B',
  },
  logoText: { fontSize: 15, fontWeight: 'bold', color: '#1E293B', fontFamily: 'Helvetica-Bold' },
  logoSub: { fontSize: 8, color: '#64748B', marginTop: 2 },
  tajuk: {
    fontSize: 14, fontFamily: 'Helvetica-Bold',
    color: '#1E293B', marginBottom: 4,
  },
  subjudul: { fontSize: 10, color: '#64748B' },
  maklumatBox: {
    backgroundColor: '#F8FAFC', borderRadius: 6,
    padding: '10px 14px', marginBottom: 16,
    flexDirection: 'row', gap: 24,
  },
  maklumatLabel: { fontSize: 8, color: '#64748B', fontFamily: 'Helvetica-Bold', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 2 },
  maklumatNilai: { fontSize: 10, color: '#0F172A', fontFamily: 'Helvetica-Bold' },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#1E293B',
    padding: '7px 10px',
    borderRadius: '4px 4px 0 0',
  },
  tableHeaderText: {
    fontSize: 8, fontFamily: 'Helvetica-Bold',
    color: '#FFFFFF', textTransform: 'uppercase', letterSpacing: 0.8,
  },
  tableRow: {
    flexDirection: 'row',
    padding: '7px 10px',
    borderBottom: '1px solid #E2E8F0',
  },
  tableRowAlt: {
    backgroundColor: '#F8FAFC',
  },
  colTarikh: { width: '22%' },
  colHari: { width: '16%' },
  colStatus: { width: '20%' },
  colNota: { flex: 1 },
  badgeHadir: { color: '#166534', fontFamily: 'Helvetica-Bold' },
  badgeTidak: { color: '#9F1239', fontFamily: 'Helvetica-Bold' },
  badgeCuti: { color: '#92400E', fontFamily: 'Helvetica-Bold' },
  summaryBox: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
    marginBottom: 12,
  },
  summaryCard: {
    flex: 1, borderRadius: 8,
    padding: '12px 14px',
    border: '1px solid #E2E8F0',
  },
  summaryLabel: { fontSize: 8, color: '#64748B', fontFamily: 'Helvetica-Bold', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 4 },
  summaryNilai: { fontSize: 20, fontFamily: 'Helvetica-Bold', color: '#1E293B' },
  summaryUnit: { fontSize: 9, color: '#64748B', marginTop: 2 },
  statusBox: {
    padding: '10px 14px', borderRadius: 8,
    flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16,
  },
  footer: {
    marginTop: 'auto', paddingTop: 12,
    borderTop: '1px solid #E2E8F0',
  },
  footerText: { fontSize: 8, color: '#94A3B8' },
})

type Rekod = {
  tarikh: string
  status: 'Hadir' | 'Tidak Hadir' | 'Cuti'
  nota: string | null
}

type SilibusSub = { nama: string; status: 'Belum' | 'Sedang' | 'Selesai'; nota: string | null }
type SilibusTajuk = { nama: string; selesai: number; jumlah: number; peratus: number; subtajuk: SilibusSub[] }
type SilibusLaporan = {
  jumlah: number
  selesai: number
  sedang: number
  belum: number
  peratus: number
  tajuk: SilibusTajuk[]
}

type PertMedal = 'Emas' | 'Perak' | 'Gangsa'
type PertRekod = { nama: string; tarikh: string; kedudukan: number; jumlah_peserta: number; mata: number; pingat: PertMedal | null }
type PertTitik = { label: string; nilai: number }
type PertLaporan = {
  ringkasan: {
    bilPertandingan: number
    kedudukanTerbaik: number | null
    purataKedudukan: number | null
    jumlahMata: number
    emas: number
    perak: number
    gangsa: number
    rating: number
    taraf: { nama: string; ikon: string; warna: string }
  }
  rekod: PertRekod[]
  siri: PertTitik[]
}

// Graf progres rating (SVG dalam PDF).
function GrafPertandinganPDF({ siri, warna }: { siri: PertTitik[]; warna: string }) {
  if (!siri || siri.length < 2) return null
  const W = 500, H = 130, padL = 30, padR = 12, padT = 12, padB = 20
  const plotW = W - padL - padR, plotH = H - padT - padB
  const nilai = siri.map((s) => s.nilai)
  let minY = Math.min(...nilai), maxY = Math.max(...nilai)
  if (minY === maxY) { minY -= 10; maxY += 10 }
  const buf = (maxY - minY) * 0.15; minY -= buf; maxY += buf
  const range = maxY - minY || 1
  const X = (i: number) => padL + (i / (siri.length - 1)) * plotW
  const Y = (v: number) => padT + plotH - ((v - minY) / range) * plotH
  const points = siri.map((s, i) => `${X(i)},${Y(s.nilai)}`).join(' ')
  const banyak = siri.length > 8
  const langkah = banyak ? Math.ceil(siri.length / 6) : 1
  return (
    <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ marginBottom: 8 }}>
      {[maxY, (minY + maxY) / 2, minY].map((v, i) => (
        <G key={`g${i}`}>
          <Line x1={padL} y1={Y(v)} x2={W - padR} y2={Y(v)} stroke="#E2E8F0" strokeWidth={0.5} />
          <Text x={padL - 4} y={Y(v) + 3} textAnchor="end" fill="#94A3B8" style={{ fontSize: 7 }}>{Math.round(v)}</Text>
        </G>
      ))}
      <Polyline points={points} fill="none" stroke={warna} strokeWidth={1.5} />
      {siri.map((s, i) => (
        <G key={`p${i}`}>
          <Circle cx={X(i)} cy={Y(s.nilai)} r={2} fill={warna} />
          {(i === 0 || i === siri.length - 1 || i % langkah === 0) && (
            <Text x={X(i)} y={H - 6} textAnchor="middle" fill="#94A3B8" style={{ fontSize: 6.5 }}>{s.label}</Text>
          )}
        </G>
      ))}
    </Svg>
  )
}

const WARNA_PINGAT_PDF: Record<PertMedal, string> = {
  Emas: '#B45309', Perak: '#475569', Gangsa: '#9A3412',
}

type Props = {
  nama_pelajar: string
  cawangan: string
  jenis_kelas: string
  bulan: string
  tahun: number
  rekod: Rekod[]
  jumlahHadir: number
  jumlahTidakHadir: number
  jumlahCuti: number
  peratus: number
  perluBayar: boolean
  silibus?: SilibusLaporan | null
  pertandingan?: PertLaporan | null
  // Mod Keseluruhan: jadual pecahan per bulan menggantikan rekod harian
  ringkasanBulan?: BulanRingkasan[] | null
  tempoh?: string
}

type BulanRingkasan = {
  kunci: string
  nama: string
  tahun: number
  hadir: number
  tidakHadir: number
  cuti: number
  peratus: number
  sudahBayar: boolean
  perluBayar: boolean
}

const WARNA_SILIBUS: Record<SilibusSub['status'], { fg: string }> = {
  Belum: { fg: '#94A3B8' },
  Sedang: { fg: '#92400E' },
  Selesai: { fg: '#166534' },
}

const HARI_SINGKAT = ['Ahd', 'Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab']

function formatTarikhMelayu(dateStr: string) {
  const d = new Date(dateStr)
  return d.toLocaleDateString('ms-MY', { day: 'numeric', month: 'short', year: 'numeric' })
}

function hariSingkat(dateStr: string) {
  const d = new Date(dateStr)
  return HARI_SINGKAT[d.getDay()]
}

export type PropsLaporanPDF = Props

export function LaporanPDF(props: Props) {
  const labelTempoh = props.tempoh ?? `${props.bulan} ${props.tahun}`
  return (
    <Document title={`Laporan Kehadiran — ${props.nama_pelajar} — ${labelTempoh}`} author="CFK HUB">
      <HalamanLaporan {...props} />
    </Document>
  )
}

// Satu halaman (boleh melimpah ke beberapa muka) laporan seorang pelajar —
// diguna oleh LaporanPDF (seorang) dan LaporanPukalPDF (semua pelajar aktif)
export function HalamanLaporan({
  nama_pelajar, cawangan, jenis_kelas,
  bulan, tahun, rekod,
  jumlahHadir, jumlahTidakHadir, jumlahCuti,
  peratus, perluBayar, silibus, pertandingan,
  ringkasanBulan, tempoh,
}: Props) {
  const labelTempoh = tempoh ?? `${bulan} ${tahun}`
  const tertunggak = ringkasanBulan ? ringkasanBulan.filter((m) => m.perluBayar) : []
  return (
      <Page size="A4" style={s.page}>
        {/* Header */}
        <View style={s.header}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Image src={LOGO_CFK} style={{ height: 42, width: 52 }} />
            <View>
              <Text style={s.logoText}>CFK HUB</Text>
              <Text style={s.logoSub}>Catur Untuk Kanak-Kanak</Text>
            </View>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={s.tajuk}>Laporan Kehadiran</Text>
            <Text style={s.subjudul}>{labelTempoh}</Text>
          </View>
        </View>

        {/* Maklumat Pelajar */}
        <View style={s.maklumatBox}>
          <View style={{ flex: 1 }}>
            <Text style={s.maklumatLabel}>Nama Pelajar</Text>
            <Text style={s.maklumatNilai}>{nama_pelajar}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.maklumatLabel}>Cawangan</Text>
            <Text style={s.maklumatNilai}>{cawangan}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.maklumatLabel}>Jenis Kelas</Text>
            <Text style={s.maklumatNilai}>{jenis_kelas}</Text>
          </View>
        </View>

        {/* Jadual Rekod */}
        {ringkasanBulan ? (
          <View style={{ marginBottom: 4 }}>
            <View style={s.tableHeader}>
              <Text style={[s.tableHeaderText, { width: '24%' }]}>Bulan</Text>
              <Text style={[s.tableHeaderText, { width: '13%', textAlign: 'center' }]}>Hadir</Text>
              <Text style={[s.tableHeaderText, { width: '15%', textAlign: 'center' }]}>T. Hadir</Text>
              <Text style={[s.tableHeaderText, { width: '12%', textAlign: 'center' }]}>Cuti</Text>
              <Text style={[s.tableHeaderText, { width: '18%', textAlign: 'center' }]}>Kehadiran</Text>
              <Text style={[s.tableHeaderText, { flex: 1, textAlign: 'center' }]}>Yuran</Text>
            </View>
            {ringkasanBulan.map((m, i) => (
              <View key={m.kunci} style={[s.tableRow, i % 2 === 1 ? s.tableRowAlt : {}]}>
                <Text style={{ fontSize: 9, color: '#0F172A', fontFamily: 'Helvetica-Bold', width: '24%' }}>{m.nama} {m.tahun}</Text>
                <Text style={[{ fontSize: 9, width: '13%', textAlign: 'center' }, s.badgeHadir]}>{m.hadir}</Text>
                <Text style={[{ fontSize: 9, width: '15%', textAlign: 'center' }, s.badgeTidak]}>{m.tidakHadir}</Text>
                <Text style={[{ fontSize: 9, width: '12%', textAlign: 'center' }, s.badgeCuti]}>{m.cuti}</Text>
                <Text style={{ fontSize: 9, width: '18%', textAlign: 'center', fontFamily: 'Helvetica-Bold', color: m.peratus < 50 ? '#B91C1C' : m.peratus < 75 ? '#B45309' : '#166534' }}>{m.peratus}%</Text>
                <Text style={{ fontSize: 9, flex: 1, textAlign: 'center', fontFamily: 'Helvetica-Bold', color: m.sudahBayar ? '#166534' : m.perluBayar ? '#C2410C' : '#94A3B8' }}>
                  {m.sudahBayar ? 'Dibayar' : m.perluBayar ? 'Belum' : '-'}
                </Text>
              </View>
            ))}
            {ringkasanBulan.length === 0 && (
              <View style={{ padding: '20px', textAlign: 'center' }}>
                <Text style={{ fontSize: 10, color: '#64748B' }}>Tiada rekod kehadiran lagi.</Text>
              </View>
            )}
          </View>
        ) : rekod.length > 0 ? (
          <View style={{ marginBottom: 4 }}>
            <View style={s.tableHeader}>
              <Text style={[s.tableHeaderText, s.colTarikh]}>Tarikh</Text>
              <Text style={[s.tableHeaderText, s.colHari]}>Hari</Text>
              <Text style={[s.tableHeaderText, s.colStatus]}>Status</Text>
              <Text style={[s.tableHeaderText, s.colNota]}>Nota</Text>
            </View>
            {rekod.map((r, i) => (
              <View key={r.tarikh} style={[s.tableRow, i % 2 === 1 ? s.tableRowAlt : {}]}>
                <Text style={[{ fontSize: 9, color: '#0F172A' }, s.colTarikh]}>{formatTarikhMelayu(r.tarikh)}</Text>
                <Text style={[{ fontSize: 9, color: '#64748B' }, s.colHari]}>{hariSingkat(r.tarikh)}</Text>
                <Text style={[
                  { fontSize: 9 }, s.colStatus,
                  r.status === 'Hadir' ? s.badgeHadir : r.status === 'Tidak Hadir' ? s.badgeTidak : s.badgeCuti,
                ]}>
                  {r.status}
                </Text>
                <Text style={[{ fontSize: 9, color: '#64748B' }, s.colNota]}>{r.nota || '—'}</Text>
              </View>
            ))}
          </View>
        ) : (
          <View style={{ padding: '20px', textAlign: 'center' }}>
            <Text style={{ fontSize: 10, color: '#64748B' }}>Tiada rekod kehadiran untuk bulan ini.</Text>
          </View>
        )}

        {/* Ringkasan */}
        <View style={s.summaryBox}>
          <View style={[s.summaryCard, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}>
            <Text style={[s.summaryLabel, { color: '#166534' }]}>Hadir</Text>
            <Text style={[s.summaryNilai, { color: '#166534' }]}>{jumlahHadir}</Text>
            <Text style={[s.summaryUnit, { color: '#166534' }]}>sesi</Text>
          </View>
          <View style={[s.summaryCard, { backgroundColor: '#FFF1F2', borderColor: '#FECDD3' }]}>
            <Text style={[s.summaryLabel, { color: '#9F1239' }]}>Tidak Hadir</Text>
            <Text style={[s.summaryNilai, { color: '#9F1239' }]}>{jumlahTidakHadir}</Text>
            <Text style={[s.summaryUnit, { color: '#9F1239' }]}>sesi</Text>
          </View>
          <View style={[s.summaryCard, { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }]}>
            <Text style={[s.summaryLabel, { color: '#92400E' }]}>Cuti</Text>
            <Text style={[s.summaryNilai, { color: '#92400E' }]}>{jumlahCuti}</Text>
            <Text style={[s.summaryUnit, { color: '#92400E' }]}>sesi</Text>
          </View>
          <View style={[s.summaryCard, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' }]}>
            <Text style={[s.summaryLabel, { color: '#1E40AF' }]}>Kehadiran</Text>
            <Text style={[s.summaryNilai, { color: '#1E40AF' }]}>{peratus}%</Text>
            <Text style={[s.summaryUnit, { color: '#1E40AF' }]}>daripada {rekod.length} sesi</Text>
          </View>
        </View>

        {/* Status Yuran */}
        {ringkasanBulan ? (
          <View style={[s.statusBox, {
            backgroundColor: tertunggak.length > 0 ? '#FFF7ED' : '#F0FDF4',
            border: `1px solid ${tertunggak.length > 0 ? '#FED7AA' : '#BBF7D0'}`,
          }]}>
            <Text style={{ fontSize: 10, fontFamily: 'Helvetica-Bold', color: tertunggak.length > 0 ? '#C2410C' : '#166534' }}>
              {tertunggak.length > 0
                ? `${tertunggak.length} bulan yuran belum dijelaskan: ${tertunggak.map((m) => `${m.nama} ${m.tahun}`).join(', ')}.`
                : `Tiada yuran tertunggak (${ringkasanBulan.length} bulan direkod).`}
            </Text>
          </View>
        ) : (
        <View style={[s.statusBox, {
          backgroundColor: perluBayar ? '#FFF7ED' : '#F0FDF4',
          border: `1px solid ${perluBayar ? '#FED7AA' : '#BBF7D0'}`,
        }]}>
          <Text style={{
            fontSize: 10, fontFamily: 'Helvetica-Bold',
            color: perluBayar ? '#C2410C' : '#166534',
          }}>
            {perluBayar
              ? `Yuran bulan ${bulan} ${tahun} perlu dijelaskan — ${jumlahHadir} sesi hadir (had minimum 4 sesi).`
              : jumlahHadir >= 4
                ? `Yuran bulan ${bulan} ${tahun} telah dijelaskan.`
                : `Bilangan kehadiran (${jumlahHadir} sesi) belum mencapai had minimum (4 sesi).`
            }
          </Text>
        </View>
        )}

        {/* Progress Silibus */}
        {silibus && silibus.jumlah > 0 && (
          <View style={{ marginBottom: 16 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }} wrap={false}>
              <Text style={{ fontSize: 11, fontFamily: 'Helvetica-Bold', color: '#1E293B' }}>Progress Silibus (Wajib)</Text>
              <Text style={{ fontSize: 9, color: '#64748B', fontFamily: 'Helvetica-Bold' }}>
                {silibus.selesai}/{silibus.jumlah} selesai ({silibus.peratus}%) · {silibus.sedang} sedang · {silibus.belum} belum
              </Text>
            </View>
            {silibus.tajuk.map((t, ti) => (
              <View key={ti} style={{ marginBottom: 8, border: '1px solid #E2E8F0', borderRadius: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', backgroundColor: '#F1F5F9', padding: '5px 10px' }}>
                  <Text style={{ fontSize: 9, fontFamily: 'Helvetica-Bold', color: '#1E293B' }}>{t.nama}</Text>
                  <Text style={{ fontSize: 8, color: '#64748B', fontFamily: 'Helvetica-Bold' }}>{t.selesai}/{t.jumlah} ({t.peratus}%)</Text>
                </View>
                {t.subtajuk.map((sub, si) => (
                  <View key={si} style={[{ flexDirection: 'row', justifyContent: 'space-between', padding: '4px 10px' }, si % 2 === 1 ? { backgroundColor: '#F8FAFC' } : {}]}>
                    <Text style={{ fontSize: 8, color: '#0F172A', flex: 1, paddingRight: 8 }}>
                      {sub.nama}{sub.nota ? `  ·  ${sub.nota}` : ''}
                    </Text>
                    <Text style={{ fontSize: 8, fontFamily: 'Helvetica-Bold', color: WARNA_SILIBUS[sub.status].fg }}>{sub.status}</Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        )}

        {/* Pencapaian Pertandingan */}
        {pertandingan && pertandingan.rekod.length > 0 && (
          <View style={{ marginBottom: 16 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }} wrap={false}>
              <Text style={{ fontSize: 11, fontFamily: 'Helvetica-Bold', color: '#1E293B' }}>Pencapaian Pertandingan</Text>
              <Text style={{ fontSize: 9, color: '#64748B', fontFamily: 'Helvetica-Bold' }}>
                Taraf {pertandingan.ringkasan.taraf.nama} · Rating {pertandingan.ringkasan.rating}
              </Text>
            </View>
            <Text style={{ fontSize: 9, color: '#475569', marginBottom: 6 }}>
              {pertandingan.ringkasan.bilPertandingan} pertandingan · Terbaik {pertandingan.ringkasan.kedudukanTerbaik ? `#${pertandingan.ringkasan.kedudukanTerbaik}` : '—'} · Purata #{pertandingan.ringkasan.purataKedudukan ?? '—'} · {formatMata(pertandingan.ringkasan.jumlahMata)} mata · Pingat {pertandingan.ringkasan.emas}E / {pertandingan.ringkasan.perak}P / {pertandingan.ringkasan.gangsa}G
            </Text>
            {pertandingan.siri.length >= 2 && (
              <View wrap={false}>
                <GrafPertandinganPDF siri={pertandingan.siri} warna={pertandingan.ringkasan.taraf.warna} />
              </View>
            )}
            <View style={s.tableHeader}>
              <Text style={[s.tableHeaderText, { width: '46%' }]}>Pertandingan</Text>
              <Text style={[s.tableHeaderText, { width: '24%' }]}>Tarikh</Text>
              <Text style={[s.tableHeaderText, { width: '15%' }]}>Tempat</Text>
              <Text style={[s.tableHeaderText, { width: '15%' }]}>Mata</Text>
            </View>
            {pertandingan.rekod.map((r, i) => (
              <View key={i} style={[s.tableRow, i % 2 === 1 ? s.tableRowAlt : {}]}>
                <Text style={[{ fontSize: 9, color: '#0F172A' }, { width: '46%' }]}>{r.nama}</Text>
                <Text style={[{ fontSize: 9, color: '#64748B' }, { width: '24%' }]}>{r.tarikh ? formatTarikhMelayu(r.tarikh) : '—'}</Text>
                <Text style={[{ fontSize: 9, fontFamily: 'Helvetica-Bold', color: r.pingat ? WARNA_PINGAT_PDF[r.pingat] : '#0F172A' }, { width: '15%' }]}>#{r.kedudukan}/{r.jumlah_peserta}</Text>
                <Text style={[{ fontSize: 9, color: '#0F172A' }, { width: '15%' }]}>{formatMata(r.mata)}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Footer */}
        <View style={s.footer}>
          <Text style={s.footerText}>
            Laporan ini dijana secara automatik oleh CFK HUB pada {new Date().toLocaleDateString('ms-MY')}.
          </Text>
          <Text style={[s.footerText, { marginTop: 2 }]}>
            Untuk pertanyaan, sila hubungi jurulatih atau pentadbir CFK.
          </Text>
        </View>
      </Page>
  )
}
