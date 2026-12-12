import type { SupabaseClient } from '@supabase/supabase-js'
import { petaProgresPelajar, statusSubtajuk, type ProgresPelajarBaris, type StatusProgres } from '@/lib/silibus'
import { kiraRingkasanPertandingan, kiraSiriRating, type JenisPingat } from '@/lib/pertandingan'
import type { PropsLaporanPDF } from '@/components/pdf/LaporanPDF'

// Data laporan tahunan SEMUA pelajar aktif — logik sama dengan mod
// Keseluruhan di /laporan, tetapi ditarik secara pukal (satu set query untuk
// semua pelajar) dan dihadkan kepada satu tahun kalendar.

type Status = 'Hadir' | 'Tidak Hadir' | 'Cuti'

export type BarisRingkasanPukal = {
  nama: string
  cawangan: string
  hadir: number
  tidakHadir: number
  cuti: number
  peratus: number
  bulanTertunggak: number
}

// Supabase hadkan 1000 baris setiap request — tarik ikut halaman sampai habis
async function semuaBaris<T>(
  bina: (dari: number, hingga: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
): Promise<T[]> {
  const SAIZ = 1000
  const hasil: T[] = []
  for (let dari = 0; ; dari += SAIZ) {
    const { data, error } = await bina(dari, dari + SAIZ - 1)
    if (error) throw new Error(error.message)
    hasil.push(...(data ?? []))
    if (!data || data.length < SAIZ) break
  }
  return hasil
}

function namaBulan(tahun: number, bulan: number) {
  return new Date(tahun, bulan - 1, 1).toLocaleString('ms-MY', { month: 'long' })
}

export async function janaDataLaporanPukal(
  supabase: SupabaseClient,
  tahun: number,
  onProgres?: (mesej: string) => void
): Promise<{ laporan: PropsLaporanPDF[]; ringkasan: BarisRingkasanPukal[] }> {
  const mula = `${tahun}-01-01`
  const akhir = `${tahun}-12-31`

  onProgres?.('Memuat senarai pelajar aktif...')
  type BarisPelajar = { id: string; nama_penuh: string; jenis_kelas: string; cawangan: { nama: string } | null }
  const pelajar = (await semuaBaris((d, h) => supabase
    .from('pelajar')
    .select('id, nama_penuh, jenis_kelas, cawangan:cawangan_daftar_id(nama)')
    .eq('status', 'Aktif')
    .order('id')
    .range(d, h))) as unknown as BarisPelajar[]
  pelajar.sort((a, b) =>
    (a.cawangan?.nama ?? '').localeCompare(b.cawangan?.nama ?? '') || a.nama_penuh.localeCompare(b.nama_penuh))

  onProgres?.('Memuat rekod kehadiran & yuran...')
  type BarisKehadiran = { pelajar_id: string; tarikh: string; status: Status; nota: string | null }
  type BarisResit = { pelajar_id: string; bulan_bayaran: string; tahun_bayaran: number }
  const [kehadiran, resit] = await Promise.all([
    semuaBaris<BarisKehadiran>((d, h) => supabase
      .from('kehadiran')
      .select('pelajar_id, tarikh, status, nota')
      .gte('tarikh', mula).lte('tarikh', akhir)
      .order('tarikh').order('id')
      .range(d, h)),
    semuaBaris<BarisResit>((d, h) => supabase
      .from('resit')
      .select('pelajar_id, bulan_bayaran, tahun_bayaran')
      .eq('status', 'Aktif').eq('tahun_bayaran', tahun)
      .order('id')
      .range(d, h)),
  ])

  onProgres?.('Memuat silibus & pertandingan...')
  const { data: tajukRows } = await supabase
    .from('silibus_tajuk')
    .select('id, nama, susunan')
    .eq('wajib', true)
    .eq('status', 'Aktif')
    .order('susunan')
  const tajukIds = (tajukRows ?? []).map((t) => t.id)
  type BarisSub = { id: string; tajuk_id: string; nama: string; nota: string | null }
  type BarisKeputusan = {
    pelajar_id: string; kedudukan: number; jumlah_peserta: number; mata: number
    pingat: JenisPingat | null; pertandingan: { nama: string; tarikh: string } | null
  }
  const [subtajuk, progres, keputusan] = await Promise.all([
    tajukIds.length > 0
      ? semuaBaris<BarisSub>((d, h) => supabase
        .from('silibus_subtajuk')
        .select('id, tajuk_id, nama, nota')
        .in('tajuk_id', tajukIds)
        .order('susunan').order('id')
        .range(d, h))
      : Promise.resolve([] as BarisSub[]),
    tajukIds.length > 0
      ? semuaBaris<ProgresPelajarBaris>((d, h) => supabase
        .from('silibus_progress_pelajar')
        .select('id, subtajuk_id, pelajar_id, status')
        .order('id')
        .range(d, h))
      : Promise.resolve([] as ProgresPelajarBaris[]),
    semuaBaris((d, h) => supabase
      .from('pertandingan_keputusan')
      .select('pelajar_id, kedudukan, jumlah_peserta, mata, pingat, pertandingan:pertandingan_id(nama, tarikh)')
      .order('id')
      .range(d, h)) as unknown as Promise<BarisKeputusan[]>,
  ])
  const petaSilibus = petaProgresPelajar(progres)

  // Kumpul ikut pelajar
  const kehadiranIkut = new Map<string, BarisKehadiran[]>()
  for (const k of kehadiran) {
    const senarai = kehadiranIkut.get(k.pelajar_id)
    if (senarai) senarai.push(k)
    else kehadiranIkut.set(k.pelajar_id, [k])
  }
  const resitIkut = new Map<string, Set<string>>()
  for (const r of resit) {
    if (!resitIkut.has(r.pelajar_id)) resitIkut.set(r.pelajar_id, new Set())
    resitIkut.get(r.pelajar_id)!.add(`${r.bulan_bayaran} ${r.tahun_bayaran}`)
  }
  // Pertandingan dalam tahun laporan sahaja
  const keputusanIkut = new Map<string, BarisKeputusan[]>()
  for (const k of keputusan) {
    const t = k.pertandingan?.tarikh ?? ''
    if (t < mula || t > akhir) continue
    const senarai = keputusanIkut.get(k.pelajar_id)
    if (senarai) senarai.push(k)
    else keputusanIkut.set(k.pelajar_id, [k])
  }

  onProgres?.(`Menyusun laporan ${pelajar.length} pelajar...`)
  const laporan: PropsLaporanPDF[] = []
  const ringkasan: BarisRingkasanPukal[] = []
  for (const p of pelajar) {
    const rekod = (kehadiranIkut.get(p.id) ?? []).map((k) => ({ tarikh: k.tarikh, status: k.status, nota: k.nota }))
    const jumlahHadir = rekod.filter((r) => r.status === 'Hadir').length
    const jumlahTidakHadir = rekod.filter((r) => r.status === 'Tidak Hadir').length
    const jumlahCuti = rekod.filter((r) => r.status === 'Cuti').length
    const peratus = rekod.length > 0 ? Math.round((jumlahHadir / rekod.length) * 100) : 0

    // Pecahan per bulan (Jan → Dis) — hanya bulan yang ada rekod
    const resitSet = resitIkut.get(p.id) ?? new Set<string>()
    const ringkasanBulan = []
    for (let bln = 1; bln <= 12; bln++) {
      const kunci = `${tahun}-${String(bln).padStart(2, '0')}`
      const senarai = rekod.filter((r) => r.tarikh.startsWith(kunci))
      if (senarai.length === 0) continue
      const nama = namaBulan(tahun, bln)
      const hadir = senarai.filter((r) => r.status === 'Hadir').length
      const sudahBayar = resitSet.has(`${nama} ${tahun}`)
      ringkasanBulan.push({
        kunci, nama, tahun, hadir,
        tidakHadir: senarai.filter((r) => r.status === 'Tidak Hadir').length,
        cuti: senarai.filter((r) => r.status === 'Cuti').length,
        peratus: Math.round((hadir / senarai.length) * 100),
        sudahBayar,
        perluBayar: hadir >= 4 && !sudahBayar,
      })
    }

    // Silibus wajib (status semasa)
    let silibus: PropsLaporanPDF['silibus'] = null
    if (tajukIds.length > 0) {
      const tajuk = (tajukRows ?? []).map((t) => {
        const sub = subtajuk
          .filter((x) => x.tajuk_id === t.id)
          .map((x) => ({ nama: x.nama, status: statusSubtajuk(petaSilibus, x.id, p.id) as StatusProgres, nota: x.nota }))
        const selesai = sub.filter((x) => x.status === 'Selesai').length
        return { nama: t.nama, selesai, jumlah: sub.length, peratus: sub.length > 0 ? Math.round((selesai / sub.length) * 100) : 0, subtajuk: sub }
      })
      const jumlah = tajuk.reduce((a, t) => a + t.jumlah, 0)
      const selesai = tajuk.reduce((a, t) => a + t.selesai, 0)
      const sedang = tajuk.reduce((a, t) => a + t.subtajuk.filter((x) => x.status === 'Sedang').length, 0)
      silibus = { jumlah, selesai, sedang, belum: jumlah - selesai - sedang, peratus: jumlah > 0 ? Math.round((selesai / jumlah) * 100) : 0, tajuk }
    }

    // Pertandingan dalam tahun
    let pertandingan: PropsLaporanPDF['pertandingan'] = null
    const kRows = keputusanIkut.get(p.id) ?? []
    if (kRows.length > 0) {
      pertandingan = {
        ringkasan: kiraRingkasanPertandingan(kRows.map((k) => ({
          kedudukan: k.kedudukan, jumlah_peserta: k.jumlah_peserta, mata: k.mata, pingat: k.pingat,
        }))),
        rekod: kRows
          .map((k) => ({
            nama: k.pertandingan?.nama ?? 'Pertandingan',
            tarikh: k.pertandingan?.tarikh ?? '',
            kedudukan: k.kedudukan, jumlah_peserta: k.jumlah_peserta, mata: k.mata, pingat: k.pingat,
          }))
          .sort((a, b) => (a.tarikh < b.tarikh ? 1 : -1)),
        siri: kiraSiriRating(kRows.map((k) => ({
          kedudukan: k.kedudukan, jumlah_peserta: k.jumlah_peserta, tarikh: k.pertandingan?.tarikh ?? null,
        }))),
      }
    }

    const cawangan = p.cawangan?.nama ?? '—'
    laporan.push({
      nama_pelajar: p.nama_penuh,
      cawangan,
      jenis_kelas: p.jenis_kelas,
      bulan: '',
      tahun,
      rekod,
      jumlahHadir, jumlahTidakHadir, jumlahCuti, peratus,
      perluBayar: false,
      silibus,
      pertandingan,
      ringkasanBulan,
      tempoh: `Tahun ${tahun}`,
    })
    ringkasan.push({
      nama: p.nama_penuh, cawangan,
      hadir: jumlahHadir, tidakHadir: jumlahTidakHadir, cuti: jumlahCuti, peratus,
      bulanTertunggak: ringkasanBulan.filter((m) => m.perluBayar).length,
    })
  }

  return { laporan, ringkasan }
}
