'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { CheckCircle2, UserMinus, Search, X, UserPlus, ListChecks, RefreshCw } from 'lucide-react'
import { toast } from '@/lib/stores/toast-store'
import { DialogSah } from '@/components/ui/DialogSah'

type Pelajar = {
  id: string
  nama_penuh: string
  cawangan_daftar_id: string
  cawangan_nama: string
  jenis_kelas: 'Kumpulan' | 'Personal' | 'Kumpulan+Personal'
}

type Cawangan = {
  id: string
  nama: string
}

type ToggleStatus = 'Hadir' | 'Tidak Hadir' | 'Cuti'

// Butang tanda kehadiran harian (jurulatih) — 'Tidak Hadir' dibuang untuk
// rekod ringkas; pelajar yang berhenti ditanda Tak Aktif dan disembunyikan.
const BUTANG_STATUS: ToggleStatus[] = ['Hadir', 'Cuti']

// Nilai chip khas untuk penapis pelajar kelas Personal (bukan id cawangan)
const CHIP_PERSONAL = '__personal__'

interface Props {
  pelajar: Pelajar[]
  cawangan: Cawangan[]
  userId: string
  tarikhHariIni: string
  rekodSedia: Record<string, ToggleStatus>
  sesiSedia: Record<string, { status: string; cawangan_sesi_id: string | null }>
}

export function JurulatihKehadiranKlient({ pelajar, cawangan, userId, tarikhHariIni, rekodSedia, sesiSedia }: Props) {
  const [cawanganChip, setCawanganChip] = useState<string>('')
  const [carian, setCarian] = useState('')
  const [senarai, setSenarai] = useState<Pelajar[]>(pelajar)
  const [toggles, setToggles] = useState<Record<string, ToggleStatus | null>>(rekodSedia)
  const [loading, setLoading] = useState(false)
  const [berjaya, setBerjaya] = useState(false)
  const [ralat, setRalat] = useState<string | null>(null)
  const [menyahaktif, setMenyahaktif] = useState<string | null>(null)
  // Senarai perubahan yang akan menimpa rekod hari ini — bukan null = dialog terbuka
  const [amaranTimpa, setAmaranTimpa] = useState<string[] | null>(null)
  // Rekod hari ini yang diketahui (snapshot server, disegar semula setiap kali simpan)
  const [sedia, setSedia] = useState(sesiSedia)
  // Pelajar yang DITEKAN dalam sesi ini — hanya mereka dihantar semasa simpan.
  // Rekod sedia ada (cth. dari cawangan lain) yang tidak disentuh TIDAK dihantar
  // semula, supaya tak ditimpa dengan cawangan chip semasa.
  const [diubah, setDiubah] = useState<Set<string>>(() => new Set())
  // Panel semakan — senarai nama yang SUDAH disimpan hari ini, ikut kelas
  const [paparSenarai, setPaparSenarai] = useState(false)
  const [memuatSenarai, setMemuatSenarai] = useState(false)

  const tarikhPapar = new Date(tarikhHariIni + 'T00:00:00').toLocaleDateString('ms-MY', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })

  // Pelajar kumpulan ikut penapis cawangan; pelajar Personal boleh hadir di semua cawangan.
  // Chip khas "Personal" papar HANYA pelajar personal (semua cawangan).
  const { senaraiKumpulan, senaraiPersonal } = useMemo(() => {
    if (cawanganChip === CHIP_PERSONAL) {
      return {
        senaraiKumpulan: [] as Pelajar[],
        senaraiPersonal: senarai.filter((p) => p.jenis_kelas !== 'Kumpulan'),
      }
    }
    const kumpulan = senarai.filter(
      (p) => p.jenis_kelas !== 'Personal' && (!cawanganChip || p.cawangan_daftar_id === cawanganChip)
    )
    // UPLINK tiada kelas personal — sorok section personal untuk cawangan ini sahaja
    const namaChip = cawangan.find((c) => c.id === cawanganChip)?.nama ?? ''
    if (namaChip.trim().toUpperCase() === 'UPLINK') {
      return { senaraiKumpulan: kumpulan, senaraiPersonal: [] as Pelajar[] }
    }
    const dalamKumpulan = new Set(kumpulan.map((p) => p.id))
    const personal = senarai.filter(
      (p) => p.jenis_kelas !== 'Kumpulan' && !dalamKumpulan.has(p.id)
    )
    return { senaraiKumpulan: kumpulan, senaraiPersonal: personal }
  }, [senarai, cawanganChip, cawangan])

  const takAktif = async (p: Pelajar) => {
    if (!confirm(`Tandai ${p.nama_penuh} sebagai TIDAK AKTIF? Pelajar ini akan hilang dari senarai kehadiran. (Boleh diaktifkan semula di tab Pelajar.)`)) return
    setMenyahaktif(p.id)
    const { error } = await createClient()
      .from('pelajar')
      .update({ status: 'Tidak Aktif' })
      .eq('id', p.id)
    setMenyahaktif(null)
    if (error) { toast.error('Gagal tandai tidak aktif. Cuba lagi.'); return }
    setSenarai((prev) => prev.filter((x) => x.id !== p.id))
    setToggles((prev) => { const n = { ...prev }; delete n[p.id]; return n })
    toast.success(`${p.nama_penuh} ditandai tidak aktif.`)
  }

  // Carian hanya menapis PAPARAN — pelajar yang sudah ditanda tetap disimpan
  const kataCari = carian.trim().toUpperCase()
  const sepadanCarian = (p: Pelajar) => !kataCari || p.nama_penuh.toUpperCase().includes(kataCari)

  // Pelajar melawat: pelajar dari cawangan LAIN yang hadir di cawangan ini.
  // Muncul HANYA bila cawangan spesifik dipilih + ada carian — elak papar
  // ratusan pelajar sekaligus, dan pastikan cawangan_sesi_id = cawangan hos.
  const cawanganSpesifik = !!cawanganChip && cawanganChip !== CHIP_PERSONAL
  const senaraiMelawat = useMemo(() => {
    if (!cawanganSpesifik || !kataCari) return [] as Pelajar[]
    const sudahAda = new Set([...senaraiKumpulan, ...senaraiPersonal].map((p) => p.id))
    return senarai.filter((p) => !sudahAda.has(p.id) && p.nama_penuh.toUpperCase().includes(kataCari))
  }, [senarai, cawanganSpesifik, kataCari, senaraiKumpulan, senaraiPersonal])

  const senaraiFiltred = useMemo(
    () => [...senaraiKumpulan, ...senaraiPersonal, ...senaraiMelawat],
    [senaraiKumpulan, senaraiPersonal, senaraiMelawat]
  )

  const kumpulanPapar = senaraiKumpulan.filter(sepadanCarian)
  const personalPapar = senaraiPersonal.filter(sepadanCarian)

  const toggle = (pelajarId: string, status: ToggleStatus) => {
    setToggles((prev) => ({
      ...prev,
      [pelajarId]: prev[pelajarId] === status ? null : status,
    }))
    setDiubah((prev) => new Set(prev).add(pelajarId))
    setBerjaya(false)
  }

  const binaRecords = () => {
    // Chip Personal bukan cawangan sebenar — guna cawangan daftar pelajar
    const cawanganSesiId = cawanganChip && cawanganChip !== CHIP_PERSONAL ? cawanganChip : null
    return senaraiFiltred
      .filter((p) => diubah.has(p.id) && toggles[p.id] != null)
      .map((p) => ({
        pelajar_id: p.id,
        tarikh: tarikhHariIni,
        status: toggles[p.id]!,
        cawangan_daftar_id: p.cawangan_daftar_id,
        cawangan_sesi_id: cawanganSesiId ?? p.cawangan_daftar_id,
        direkod_oleh: userId,
      }))
  }

  // Kehadiran guna upsert (pelajar_id, tarikh) — simpanan kedua MENIMPA yang
  // pertama tanpa sebarang tanda. Paling bahaya: cawangan sesi bertukar, jadi
  // sesi itu terkira pada cawangan lain dalam Laporan Kelas.
  const cubaSimpan = async () => {
    setRalat(null)
    setBerjaya(false)
    const records = binaRecords()
    if (records.length === 0) {
      setRalat('Tiada perubahan untuk disimpan. Sila tandakan sekurang-kurangnya seorang pelajar.')
      return
    }
    // Semak rekod TERKINI dari server — snapshot semasa halaman dibuka mungkin
    // lapuk (jurulatih cawangan lain mungkin baru simpan pelajar yang sama).
    setLoading(true)
    const { data: terkini, error: errSemak } = await createClient()
      .from('kehadiran')
      .select('pelajar_id, status, cawangan_sesi_id')
      .eq('tarikh', tarikhHariIni)
      .in('pelajar_id', records.map((r) => r.pelajar_id))
    setLoading(false)
    if (errSemak) {
      setRalat('Gagal semak rekod sedia ada. Sila cuba lagi.')
      return
    }
    const sediaTerkini = { ...sedia }
    for (const r of terkini ?? []) {
      sediaTerkini[r.pelajar_id] = { status: r.status, cawangan_sesi_id: r.cawangan_sesi_id }
    }
    setSedia(sediaTerkini)

    const namaCawangan = (id: string | null) => cawangan.find((c) => c.id === id)?.nama ?? 'tanpa cawangan'
    const konflik: string[] = []
    for (const r of records) {
      const lama = sediaTerkini[r.pelajar_id]
      if (!lama) continue
      const nama = senaraiFiltred.find((p) => p.id === r.pelajar_id)?.nama_penuh ?? 'Pelajar'
      if (lama.cawangan_sesi_id !== r.cawangan_sesi_id) {
        konflik.push(`${nama}: ${namaCawangan(lama.cawangan_sesi_id)} → ${namaCawangan(r.cawangan_sesi_id)}`)
      } else if (lama.status !== r.status) {
        konflik.push(`${nama}: ${lama.status} → ${r.status}`)
      }
    }
    if (konflik.length > 0) { setAmaranTimpa(konflik); return }
    simpan(records)
  }

  const simpan = async (records: ReturnType<typeof binaRecords>) => {
    setAmaranTimpa(null)
    setLoading(true)
    setRalat(null)
    setBerjaya(false)

    const { error } = await createClient()
      .from('kehadiran')
      .upsert(records, { onConflict: 'pelajar_id,tarikh', ignoreDuplicates: false })

    if (error) {
      setRalat('Gagal simpan rekod. Sila cuba lagi.')
      setLoading(false)
      return
    }

    setSedia((prev) => {
      const n = { ...prev }
      for (const r of records) n[r.pelajar_id] = { status: r.status, cawangan_sesi_id: r.cawangan_sesi_id }
      return n
    })
    setDiubah(new Set())
    setBerjaya(true)
    setLoading(false)
  }

  // Tarik semula semua rekod hari ini — termasuk yang disimpan jurulatih lain
  const muatSemulaSenarai = async () => {
    setMemuatSenarai(true)
    const { data, error } = await createClient()
      .from('kehadiran')
      .select('pelajar_id, status, cawangan_sesi_id')
      .eq('tarikh', tarikhHariIni)
    setMemuatSenarai(false)
    if (error) { toast.error('Gagal muat senarai. Cuba lagi.'); return }
    const n: typeof sedia = {}
    for (const r of data ?? []) n[r.pelajar_id] = { status: r.status, cawangan_sesi_id: r.cawangan_sesi_id }
    setSedia(n)
  }

  // Kumpul rekod tersimpan ikut kelas (cawangan sesi); chip cawangan spesifik
  // hadkan kepada kelas itu sahaja
  const kelasDirekod = useMemo(() => {
    const namaPelajar = new Map(senarai.map((p) => [p.id, p.nama_penuh]))
    const kumpulan = new Map<string, { nama: string; status: string }[]>()
    for (const [id, r] of Object.entries(sedia)) {
      const kunci = r.cawangan_sesi_id ?? ''
      if (cawanganSpesifik && kunci !== cawanganChip) continue
      const baris = kumpulan.get(kunci) ?? []
      baris.push({ nama: namaPelajar.get(id) ?? '(pelajar tidak aktif)', status: r.status })
      kumpulan.set(kunci, baris)
    }
    return [...kumpulan.entries()]
      .map(([id, baris]) => ({
        id,
        nama: cawangan.find((c) => c.id === id)?.nama ?? 'Cawangan lain',
        baris: baris.sort((a, b) => a.nama.localeCompare(b.nama)),
      }))
      .sort((a, b) => a.nama.localeCompare(b.nama))
  }, [sedia, senarai, cawangan, cawanganSpesifik, cawanganChip])
  const jumlahDirekod = kelasDirekod.reduce((n, k) => n + k.baris.length, 0)

  const jumlahDitanda = senaraiFiltred.filter((p) => toggles[p.id] != null).length
  const jumlahHadir = senaraiFiltred.filter((p) => toggles[p.id] === 'Hadir').length
  const jumlahDiubah = senaraiFiltred.filter((p) => diubah.has(p.id) && toggles[p.id] != null).length

  const warnaToggle = {
    Hadir: { aktif: { bg: 'var(--hadir-bg)', border: 'var(--hadir-text)', color: 'var(--hadir-text)' }, pasif: {} },
    'Tidak Hadir': { aktif: { bg: 'var(--tidak-hadir-bg)', border: 'var(--tidak-hadir-text)', color: 'var(--tidak-hadir-text)' }, pasif: {} },
    Cuti: { aktif: { bg: 'var(--cuti-bg)', border: 'var(--cuti-text)', color: 'var(--cuti-text)' }, pasif: {} },
  }

  const kadPelajar = (p: Pelajar) => {
    const status = toggles[p.id] ?? null
    // Rekod hari ini sudah wujud di cawangan LAIN dari chip semasa — beri tahu
    // jurulatih supaya tak tertimpa tanpa sedar
    const lama = sedia[p.id]
    const sesiChip = cawanganSpesifik ? cawanganChip : p.cawangan_daftar_id
    const direkodLain = lama && lama.cawangan_sesi_id !== sesiChip
      ? `Sudah direkod ${lama.status} di ${cawangan.find((c) => c.id === lama.cawangan_sesi_id)?.nama ?? 'cawangan lain'}`
      : null
    return (
      <div key={p.id} style={{
        background: 'var(--card)', border: '1px solid var(--border)',
        borderRadius: '14px', padding: '12px 14px',
      }}>
        <div style={{ marginBottom: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text)' }}>{p.nama_penuh}</span>
            {p.jenis_kelas !== 'Kumpulan' && (
              <span style={{
                fontSize: '10px', fontWeight: 700,
                padding: '2px 7px', borderRadius: '10px',
                background: 'var(--cuti-bg)', color: 'var(--cuti-text)',
              }}>
                Personal
              </span>
            )}
          </div>
          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '1px' }}>{p.cawangan_nama}</div>
          {direkodLain && (
            <div style={{ fontSize: '11px', fontWeight: 600, color: '#92400E', marginTop: '3px' }}>
              {direkodLain}
            </div>
          )}
        </div>
        <div style={{ display: 'flex', gap: '6px' }}>
          {BUTANG_STATUS.map((s) => {
            const aktif = status === s
            const w = warnaToggle[s]
            return (
              <button key={s}
                onClick={() => toggle(p.id, s)}
                style={{
                  flex: 1, padding: '7px 4px',
                  borderRadius: '8px',
                  border: `1.5px solid ${aktif ? w.aktif.border : 'var(--border)'}`,
                  background: aktif ? w.aktif.bg : 'transparent',
                  color: aktif ? w.aktif.color : 'var(--text-muted)',
                  fontSize: '12px', fontWeight: aktif ? 700 : 500,
                  cursor: 'pointer', fontFamily: 'inherit',
                  transition: 'all 0.1s',
                }}
              >
                {s}
              </button>
            )
          })}
          <button
            onClick={() => takAktif(p)}
            disabled={menyahaktif === p.id}
            title="Tandai pelajar tidak aktif"
            aria-label={`Tandai ${p.nama_penuh} tidak aktif`}
            style={{
              flex: 1, padding: '7px 4px',
              borderRadius: '8px',
              border: '1.5px solid var(--border)',
              background: 'transparent',
              color: '#9F1239',
              fontSize: '12px', fontWeight: 600,
              cursor: menyahaktif === p.id ? 'wait' : 'pointer', fontFamily: 'inherit',
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px',
              transition: 'all 0.1s',
            }}
          >
            <UserMinus size={13} /> Tak Aktif
          </button>
        </div>
      </div>
    )
  }

  return (
    <div style={{ padding: '16px', paddingBottom: '100px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px', marginBottom: '16px' }}>
        <div>
          <h1 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text)', marginBottom: '2px' }}>
            Rekod Kehadiran
          </h1>
          <p style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>{tarikhPapar}</p>
        </div>
        <Link
          href="/pelajar-baharu"
          style={{
            flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: '5px',
            padding: '8px 12px', borderRadius: '10px',
            border: '1.5px solid var(--accent)', background: 'var(--card)',
            color: 'var(--accent)', fontSize: '12px', fontWeight: 700,
            textDecoration: 'none', whiteSpace: 'nowrap', marginTop: '2px',
          }}
        >
          <UserPlus size={14} /> Daftar Pelajar
        </Link>
      </div>

      {/* Chip Cawangan */}
      <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', marginBottom: '16px', paddingBottom: '4px' }}>
        {[{ id: '', nama: 'Semua' }, ...cawangan, { id: CHIP_PERSONAL, nama: 'Personal' }].map((c) => {
          const aktif = cawanganChip === c.id
          return (
            <button key={c.id}
              onClick={() => setCawanganChip(c.id)}
              style={{
                padding: '7px 14px', whiteSpace: 'nowrap',
                borderRadius: '20px', border: `1.5px solid ${aktif ? 'var(--primary)' : 'var(--border)'}`,
                background: aktif ? 'var(--primary)' : 'var(--card)',
                color: aktif ? '#FFFFFF' : 'var(--text-muted)',
                fontSize: '12.5px', fontWeight: aktif ? 700 : 500,
                cursor: 'pointer', fontFamily: 'inherit',
              }}
            >
              {c.nama}
            </button>
          )
        })}
      </div>

      {/* Carian Nama */}
      <div style={{ position: 'relative', marginBottom: '12px' }}>
        <Search size={15} style={{
          position: 'absolute', left: '13px', top: '50%',
          transform: 'translateY(-50%)', color: 'var(--text-muted)',
          pointerEvents: 'none',
        }} />
        <input
          type="search"
          value={carian}
          onChange={(e) => setCarian(e.target.value)}
          placeholder="Cari nama pelajar..."
          aria-label="Cari nama pelajar"
          style={{
            width: '100%', padding: '10px 38px 10px 36px',
            borderRadius: '12px', border: '1.5px solid var(--border)',
            background: 'var(--card)', color: 'var(--text)',
            fontSize: '13px', fontFamily: 'inherit', outline: 'none',
          }}
        />
        {carian && (
          <button
            onClick={() => setCarian('')}
            aria-label="Kosongkan carian"
            style={{
              position: 'absolute', right: '8px', top: '50%',
              transform: 'translateY(-50%)',
              width: '24px', height: '24px',
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              border: 'none', borderRadius: '50%',
              background: 'var(--border)', color: 'var(--text-muted)',
              cursor: 'pointer',
            }}
          >
            <X size={13} />
          </button>
        )}
      </div>

      {/* Hint pelajar melawat */}
      {cawanganSpesifik && !kataCari && (
        <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginBottom: '12px', padding: '0 2px', lineHeight: 1.4 }}>
          Pelajar dari cawangan lain hadir di sini? Taip nama mereka di atas untuk cari &amp; tanda kehadiran.
        </div>
      )}

      {/* Semakan — senarai nama tersimpan ikut kelas */}
      <button
        onClick={() => setPaparSenarai((v) => !v)}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
          padding: '9px 12px', marginBottom: '12px',
          borderRadius: '12px', border: '1.5px solid var(--border)',
          background: paparSenarai ? 'var(--hadir-bg)' : 'var(--card)',
          color: paparSenarai ? 'var(--hadir-text)' : 'var(--text)',
          fontSize: '12.5px', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
        }}
      >
        <ListChecks size={15} />
        {paparSenarai ? 'Tutup Senarai Direkod' : `Lihat Senarai Direkod Hari Ini (${jumlahDirekod})`}
      </button>

      {paparSenarai && (
        <div style={{
          background: 'var(--card)', border: '1px solid var(--border)',
          borderRadius: '14px', padding: '12px 14px', marginBottom: '16px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
            <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text)' }}>
              Sudah disimpan — {jumlahDirekod} pelajar
            </span>
            <button
              onClick={muatSemulaSenarai}
              disabled={memuatSenarai}
              aria-label="Muat semula senarai"
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '4px',
                padding: '5px 9px', borderRadius: '8px', border: '1px solid var(--border)',
                background: 'transparent', color: 'var(--text-muted)',
                fontSize: '11.5px', fontWeight: 600, cursor: memuatSenarai ? 'wait' : 'pointer', fontFamily: 'inherit',
              }}
            >
              <RefreshCw size={12} /> {memuatSenarai ? 'Memuat...' : 'Muat semula'}
            </button>
          </div>
          {kelasDirekod.length === 0 ? (
            <p style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
              Belum ada rekod disimpan{cawanganSpesifik ? ' untuk kelas ini' : ''} hari ini.
            </p>
          ) : kelasDirekod.map((k) => (
            <div key={k.id} style={{ marginTop: '10px' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text)', marginBottom: '4px' }}>
                {k.nama} · {k.baris.filter((b) => b.status === 'Hadir').length} hadir
                {k.baris.some((b) => b.status !== 'Hadir') && `, ${k.baris.filter((b) => b.status !== 'Hadir').length} lain`}
              </div>
              <ol style={{ margin: 0, paddingLeft: '20px' }}>
                {k.baris.map((b, i) => (
                  <li key={i} style={{ fontSize: '12.5px', color: 'var(--text)', lineHeight: 1.6 }}>
                    {b.nama}
                    {b.status !== 'Hadir' && (
                      <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--cuti-text)' }}> ({b.status})</span>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      )}

      {/* Ringkasan */}
      <div style={{
        background: 'var(--card)', border: '1px solid var(--border)',
        borderRadius: '12px', padding: '12px 16px',
        display: 'flex', justifyContent: 'space-between',
        marginBottom: '12px', fontSize: '12.5px',
      }}>
        <span style={{ color: 'var(--text-muted)' }}>{senaraiFiltred.length} pelajar</span>
        <span style={{ color: 'var(--hadir-text)', fontWeight: 700 }}>{jumlahHadir} hadir</span>
        <span style={{ color: 'var(--text-muted)' }}>{jumlahDitanda}/{senaraiFiltred.length} ditanda</span>
      </div>

      {/* Senarai Pelajar */}
      {kumpulanPapar.length + personalPapar.length + senaraiMelawat.length === 0 ? (
        <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '16px', padding: '40px 20px', textAlign: 'center' }}>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
            {kataCari
              ? `Tiada pelajar sepadan "${carian.trim()}"`
              : cawanganChip === CHIP_PERSONAL ? 'Tiada pelajar kelas personal' : 'Tiada pelajar untuk cawangan ini'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {kumpulanPapar.map(kadPelajar)}

          {/* Section Kelas Personal — pelajar personal boleh hadir di semua cawangan */}
          {personalPapar.length > 0 && (
            <>
              <div style={{ marginTop: kumpulanPapar.length > 0 ? '12px' : 0 }}>
                <h2 style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text)' }}>
                  Kelas Personal
                </h2>
                <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '1px' }}>
                  Boleh hadir kelas di semua cawangan
                </p>
              </div>
              {personalPapar.map(kadPelajar)}
            </>
          )}

          {/* Section Pelajar Dari Cawangan Lain — pelajar melawat (silang-cawangan) */}
          {senaraiMelawat.length > 0 && (
            <>
              <div style={{ marginTop: (kumpulanPapar.length > 0 || personalPapar.length > 0) ? '12px' : 0 }}>
                <h2 style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text)' }}>
                  Pelajar Dari Cawangan Lain
                </h2>
                <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '1px' }}>
                  Cari &amp; tanda pelajar yang melawat cawangan ini
                </p>
              </div>
              {senaraiMelawat.map(kadPelajar)}
            </>
          )}
        </div>
      )}

      {/* Save Bar */}
      <div style={{
        position: 'fixed', bottom: '70px', left: '50%',
        transform: 'translateX(-50%)',
        width: '100%', maxWidth: '390px',
        padding: '12px 16px',
        background: 'var(--bg)',
        borderTop: '1px solid var(--border)',
        zIndex: 90,
      }}>
        {berjaya && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: '8px',
            background: 'var(--hadir-bg)', borderRadius: '10px',
            padding: '10px 14px', marginBottom: '10px',
            fontSize: '13px', color: 'var(--hadir-text)', fontWeight: 600,
          }}>
            <CheckCircle2 size={15} />
            Rekod kehadiran berjaya disimpan!
          </div>
        )}
        {ralat && (
          <div style={{
            background: '#FFF1F2', borderRadius: '10px',
            padding: '10px 14px', marginBottom: '10px',
            fontSize: '13px', color: '#9F1239',
          }}>
            {ralat}
          </div>
        )}
        <button
          onClick={cubaSimpan}
          disabled={loading || jumlahDiubah === 0}
          style={{
            width: '100%', padding: '13px',
            background: loading || jumlahDiubah === 0 ? '#94A3B8' : 'var(--accent)',
            border: 'none', borderRadius: '12px',
            fontSize: '14px', fontWeight: 700,
            color: 'var(--accent-text)',
            cursor: loading || jumlahDiubah === 0 ? 'not-allowed' : 'pointer',
            fontFamily: 'inherit',
          }}
        >
          {loading ? 'Menyimpan...' : `Simpan Rekod Kehadiran (${jumlahDiubah})`}
        </button>
      </div>

      {amaranTimpa && (
        <DialogSah
          tajuk="Rekod kehadiran hari ini sudah wujud"
          mesej={`${amaranTimpa.length} pelajar sudah ditanda kehadiran hari ini. Menyimpan akan MENIMPA rekod sedia ada:`}
          butiran={amaranTimpa}
          akibat="Setiap pelajar hanya boleh ada SATU rekod kehadiran sehari. Jika cawangan bertukar, sesi itu akan dikira pada cawangan baharu dalam Laporan Kelas."
          labelSah="Ya, timpa rekod"
          memproses={loading}
          onSah={() => simpan(binaRecords())}
          onBatal={() => setAmaranTimpa(null)}
        />
      )}
    </div>
  )
}
