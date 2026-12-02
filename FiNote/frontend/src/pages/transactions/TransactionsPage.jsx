import { useCallback, useEffect, useRef, useState } from 'react'

// Ikon kategori 24 px (tombol kategori dan chip pratinjau)
import IconMakanan from '../../assets1/transaksiassets/makanan.png'
import IconTransportasi from '../../assets1/transaksiassets/transportasi.png'
import IconBelanja from '../../assets1/transaksiassets/belanja.png'
import IconTagihan from '../../assets1/transaksiassets/tagihan.png'
import IconHiburan from '../../assets1/transaksiassets/hiburan.png'
import IconLainnya from '../../assets1/transaksiassets/lainnya.png'

// Ikon kategori dalam kotak 48 px (daftar Transaksi Terakhir)
import TileMakanan from '../../assets1/transaksiassets/icon_makanan.png'
import TileTransportasi from '../../assets1/transaksiassets/icon_transportasi.png'
import TileBelanja from '../../assets1/transaksiassets/icon_belanja.png'
import TileTagihan from '../../assets1/transaksiassets/icon_tagihan.png'
import TileHiburan from '../../assets1/transaksiassets/icon_hiburan.png'
import TileLainnya from '../../assets1/transaksiassets/icon_lainnya.png'

import WalletIcon from '../../assets1/transaksiassets/wallet_icon.png'
import CalendarIllustration from '../../assets1/transaksiassets/ilustrasi_kalender.png'
import BreadcrumbImg from '../../assets1/transaksiassets/breadcrumb.png'
import TitleRowImg from '../../assets1/transaksiassets/title_row.png'

import {
  createTransaction,
  getTransactionCategories,
} from '../../api/transaction.api'

import {
  getDashboardSummary,
  getDashboardTerbaru,
} from '../../api/dashboard.api'

import { formatRupiah, formatTanggal } from '../../utils/format'

import AppLayout from '../../components/layout/AppLayout'
import TransactionCategorySkeleton from './TransactionCategorySkeleton'
import '../dashboard/DashboardSkeleton.css'
import './TransactionsPage.css'

/* =========================================
   KONSTANTA
========================================= */

// Urutan kategori mengikuti desain UI/UX
const CATEGORY_ORDER = [
  'Makanan',
  'Transportasi',
  'Belanja',
  'Tagihan',
  'Hiburan',
  'Lainnya',
]

// Nama kategori (huruf kecil) -> ikon
const CATEGORY_ASSETS = {
  makanan: { icon: IconMakanan, tile: TileMakanan },
  transportasi: { icon: IconTransportasi, tile: TileTransportasi },
  belanja: { icon: IconBelanja, tile: TileBelanja },
  tagihan: { icon: IconTagihan, tile: TileTagihan },
  hiburan: { icon: IconHiburan, tile: TileHiburan },
  lainnya: { icon: IconLainnya, tile: TileLainnya },
}

const MAX_NOMINAL_DIGITS = 12
const NOTE_MAX = 50
const MIN_LOADING_MS = 400 // skeleton tampil minimal, agar tidak berkedip
const NOTICE_MS = 4000

function assetOf(name) {
  return (
    CATEGORY_ASSETS[String(name || '').trim().toLowerCase()] ||
    CATEGORY_ASSETS.lainnya
  )
}

/* =========================================
   FUNGSI BANTU
========================================= */

// Mengambil daftar kategori dari response API
function getCategoriesFromResponse(result) {
  const candidates = [
    result?.data?.categories,
    result?.data?.kategori,
    result?.data?.kategoris,
    result?.categories,
    result?.kategori,
    result?.data,
  ]

  return candidates.find(Array.isArray) || []
}

function getCategoryId(category) {
  return category.kategori_id ?? category.category_id ?? category.id
}

function getCategoryName(category) {
  return (
    category.nama_kategori ??
    category.nama ??
    category.name ??
    category.namaKategori ??
    ''
  )
}

function formatCategory(category) {
  return {
    id: getCategoryId(category),
    label: getCategoryName(category),
  }
}

function orderOf(label) {
  const index = CATEGORY_ORDER.findIndex(
    (name) => name.toLowerCase() === String(label).toLowerCase(),
  )

  // Kategori yang tidak dikenal tetap ditampilkan, di urutan terakhir
  return index === -1 ? CATEGORY_ORDER.length : index
}

// "10000" -> "10.000"
function formatThousands(digits) {
  if (!digits) return ''

  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(
    Number(digits),
  )
}

const MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]
const WEEKDAYS_ID = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

const pad = (n) => String(n).padStart(2, '0')

// Date -> "YYYY-MM-DD" memakai waktu lokal (bukan UTC)
function toISODate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

// "YYYY-MM-DD" -> Date lokal
function parseISODate(value) {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function getTodayISO() {
  return toISODate(new Date())
}

/* =========================================
   IKON (SVG)
========================================= */

const iconProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
}

function PlusSquareIcon() {
  return (
    <svg {...iconProps}>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  )
}

function ChevronRightIcon() {
  return (
    <svg {...iconProps} strokeWidth={2}>
      <path d="m9 6 6 6-6 6" />
    </svg>
  )
}

function ChevronLeftIcon() {
  return (
    <svg {...iconProps} strokeWidth={2}>
      <path d="m15 6-6 6 6 6" />
    </svg>
  )
}

function CalendarIcon() {
  return (
    <svg {...iconProps}>
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </svg>
  )
}

function DocumentIcon() {
  return (
    <svg {...iconProps}>
      <path d="M7 3h7l4 4v14H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
      <path d="M14 3v4h4M9 12h6M9 16h6" />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg {...iconProps} strokeWidth={2.2}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  )
}

function ResetIcon() {
  return (
    <svg {...iconProps}>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  )
}

function ReceiptIcon() {
  return (
    <svg {...iconProps}>
      <path d="M5 3h14v18l-2.3-1.5L14.3 21 12 19.5 9.7 21l-2.4-1.5L5 21V3Z" />
      <path d="M12 7v10M14.5 9.5c-.4-.8-1.4-1.2-2.5-1.2-1.4 0-2.5.7-2.5 1.8 0 2.4 5 1.1 5 3.6 0 1.1-1.1 1.8-2.5 1.8-1.2 0-2.2-.5-2.6-1.3" />
    </svg>
  )
}

function ClockIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  )
}

function AlertIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="currentColor" />
      <path
        d="M12 7v6M12 16.5v.5"
        stroke="#fff"
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  )
}

/* =========================================
   KOMPONEN KECIL
========================================= */

function FieldError({ id, message }) {
  if (!message) return null

  return (
    <p className="transaction-field-error" id={id} role="alert">
      <AlertIcon />
      <span>{message}</span>
    </p>
  )
}

// Kolom tanggal dengan kalender pop-up (maksimal sampai hari ini)
function DateControl({ id, value, onChange, hasError, errorId }) {
  const today = getTodayISO()
  const todayDate = parseISODate(today)

  const [open, setOpen] = useState(false)
  const [viewYear, setViewYear] = useState(todayDate.getFullYear())
  const [viewMonth, setViewMonth] = useState(todayDate.getMonth())
  const wrapperRef = useRef(null)

  // Tutup saat klik di luar atau tekan Escape
  useEffect(() => {
    if (!open) return undefined

    function handlePointerDown(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setOpen(false)
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  function toggle() {
    if (!open) {
      // Saat dibuka, tampilkan bulan dari tanggal terpilih (atau bulan ini)
      const base = parseISODate(value || today)
      setViewYear(base.getFullYear())
      setViewMonth(base.getMonth())
    }
    setOpen((previous) => !previous)
  }

  const isCurrentMonth =
    viewYear === todayDate.getFullYear() && viewMonth === todayDate.getMonth()

  function goPrev() {
    if (viewMonth === 0) {
      setViewMonth(11)
      setViewYear((year) => year - 1)
    } else {
      setViewMonth((month) => month - 1)
    }
  }

  function goNext() {
    if (isCurrentMonth) return // tidak boleh melewati bulan ini

    if (viewMonth === 11) {
      setViewMonth(0)
      setViewYear((year) => year + 1)
    } else {
      setViewMonth((month) => month + 1)
    }
  }

  function pick(iso) {
    onChange(iso)
    setOpen(false)
  }

  // Grid: minggu dimulai Senin
  const offset = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
  const cells = [
    ...Array(offset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ]

  return (
    <div className="transaction-datepicker" ref={wrapperRef}>
      <button
        id={id}
        type="button"
        className={`transaction-date ${open ? 'is-open' : ''} ${
          hasError ? 'has-error' : ''
        }`}
        onClick={toggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={hasError}
        aria-describedby={hasError ? errorId : undefined}
      >
        <span className="transaction-input-icon">
          <CalendarIcon />
        </span>

        <span
          className={`transaction-date-text ${value ? '' : 'is-placeholder'}`}
        >
          {value ? formatTanggal(value) : 'dd/mm/yyyy'}
        </span>
      </button>

      {open && (
        <div
          className="transaction-calendar"
          role="dialog"
          aria-label="Pilih tanggal transaksi"
        >
          <div className="transaction-calendar-head">
            <button
              type="button"
              className="transaction-calendar-nav"
              onClick={goPrev}
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeftIcon />
            </button>

            <strong>
              {MONTHS_ID[viewMonth]} {viewYear}
            </strong>

            <button
              type="button"
              className="transaction-calendar-nav"
              onClick={goNext}
              disabled={isCurrentMonth}
              aria-label="Bulan berikutnya"
            >
              <ChevronRightIcon />
            </button>
          </div>

          <div className="transaction-calendar-grid transaction-calendar-weekdays">
            {WEEKDAYS_ID.map((name) => (
              <span key={name}>{name}</span>
            ))}
          </div>

          <div className="transaction-calendar-grid">
            {cells.map((day, index) => {
              if (!day) return <span key={`empty-${index}`} />

              const iso = `${viewYear}-${pad(viewMonth + 1)}-${pad(day)}`
              const disabled = iso > today // tanggal setelah hari ini
              const selected = iso === value
              const isToday = iso === today

              return (
                <button
                  key={iso}
                  type="button"
                  className={`transaction-calendar-day ${
                    selected ? 'selected' : ''
                  } ${isToday ? 'today' : ''}`}
                  disabled={disabled}
                  aria-pressed={selected}
                  aria-label={formatTanggal(iso)}
                  onClick={() => pick(iso)}
                >
                  {day}
                </button>
              )
            })}
          </div>

          <div className="transaction-calendar-foot">
            <button
              type="button"
              className="transaction-calendar-link"
              onClick={() => pick('')}
            >
              Hapus
            </button>
            <button
              type="button"
              className="transaction-calendar-link"
              onClick={() => pick(today)}
            >
              Hari ini
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/* =========================================
   HALAMAN TRANSAKSI
========================================= */

function TransactionsPage({ user, onLogout, onNavigate }) {
  // Isi form
  const [nominal, setNominal] = useState('') // hanya angka, tanpa titik
  const [kategori, setKategori] = useState('')
  const [tanggal, setTanggal] = useState('')
  const [catatan, setCatatan] = useState('')

  // Kategori dari backend
  const [categories, setCategories] = useState([])
  const [loadingCategories, setLoadingCategories] = useState(true)
  const [categoryError, setCategoryError] = useState('')

  // Panel kanan: pengeluaran hari ini dan transaksi terakhir
  const [todayTotal, setTodayTotal] = useState(0)
  const [recent, setRecent] = useState([])
  const [loadingSide, setLoadingSide] = useState(true)
  const [sideError, setSideError] = useState('')
  const sideLoadedRef = useRef(false)

  // Status simpan dan pesan
  const [saving, setSaving] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [notice, setNotice] = useState(null)
  const noticeTimer = useRef(null)

  /* ---------- Notifikasi ---------- */

  function showNotice(type, message) {
    window.clearTimeout(noticeTimer.current)
    setNotice({ type, message })

    noticeTimer.current = window.setTimeout(() => {
      setNotice(null)
    }, NOTICE_MS)
  }

  useEffect(() => () => window.clearTimeout(noticeTimer.current), [])

  /* ---------- Ambil kategori ---------- */

  useEffect(() => {
    let cancelled = false

    async function loadCategories() {
      setLoadingCategories(true)
      setCategoryError('')

      try {
        const minimumLoading = new Promise((resolve) => {
          setTimeout(resolve, MIN_LOADING_MS)
        })

        const [result] = await Promise.all([
          getTransactionCategories(),
          minimumLoading,
        ])

        const formatted = getCategoriesFromResponse(result)
          .map(formatCategory)
          .filter((item) => item.id != null && item.label)
          .sort((a, b) => orderOf(a.label) - orderOf(b.label))

        if (cancelled) return

        setCategories(formatted)

        if (formatted.length === 0) {
          setCategoryError(
            'Kategori belum tersedia. Periksa data kategori pada backend.',
          )
        }
      } catch (error) {
        if (cancelled) return

        setCategoryError(
          error.message || 'Gagal mengambil kategori dari server.',
        )

        if (error.status === 401) onLogout?.()
      } finally {
        if (!cancelled) setLoadingCategories(false)
      }
    }

    loadCategories()

    return () => {
      cancelled = true
    }
  }, [onLogout])

  /* ---------- Ambil pengeluaran hari ini dan transaksi terakhir ---------- */

  const loadSide = useCallback(async () => {
    setSideError('')

    try {
      // Skeleton tampil minimal hanya pada pemuatan pertama
      const minimumLoading = sideLoadedRef.current
        ? null
        : new Promise((resolve) => setTimeout(resolve, MIN_LOADING_MS))

      const [summary, terbaru] = await Promise.all([
        getDashboardSummary(),
        getDashboardTerbaru(4),
        minimumLoading,
      ])

      setTodayTotal(Number(summary?.total_pengeluaran_hari_ini) || 0)
      setRecent(
        Array.isArray(terbaru?.transactions) ? terbaru.transactions : [],
      )
    } catch (error) {
      setSideError(error.message || 'Gagal memuat data.')
    } finally {
      sideLoadedRef.current = true
      setLoadingSide(false)
    }
  }, [])

  useEffect(() => {
    loadSide()
  }, [loadSide])

  /* ---------- Perubahan isian ---------- */

  function clearError(field) {
    setFieldErrors((previous) => ({ ...previous, [field]: '' }))
    setNotice(null)
  }

  function handleNominalChange(event) {
    // Hanya angka; angka 0 di depan dibuang
    const digits = event.target.value
      .replace(/\D/g, '')
      .replace(/^0+/, '')
      .slice(0, MAX_NOMINAL_DIGITS)

    setNominal(digits)
    clearError('nominal')
  }

  function handleCatatanChange(event) {
    // Deskripsi singkat: satu baris, maksimal MAX_CATATAN karakter
    // (teks yang ditempel juga otomatis dipotong)
    const text = event.target.value
      .replace(/[\r\n]+/g, ' ')
      .slice(0, MAX_CATATAN)

    setCatatan(text)
  }

  function handleCategorySelect(categoryId) {
    setKategori(String(categoryId))
    clearError('kategori')
  }

  function resetForm() {
    setNominal('')
    setKategori('')
    setTanggal('')
    setCatatan('')
    setFieldErrors({})
    setNotice(null)
  }

  /* ---------- Simpan ---------- */

  async function handleSubmit(event) {
    event.preventDefault()

    if (saving) return

    setNotice(null)

    const errors = {}
    const amount = Number(nominal)

    if (!nominal) {
      errors.nominal = 'Nominal wajib diisi'
    } else if (!Number.isFinite(amount) || amount <= 0) {
      errors.nominal = 'Nominal harus lebih besar dari 0'
    }

    if (!kategori) {
      errors.kategori = 'Pilih salah satu kategori transaksi'
    }

    if (catatan.trim().length > NOTE_MAX) {
      errors.catatan = `Deskripsi maksimal ${NOTE_MAX} karakter`
    }

    // Pengaman: tanggal tidak boleh melewati hari ini
    if (tanggal && tanggal > getTodayISO()) {
      errors.tanggal = 'Tanggal tidak boleh melebihi hari ini'
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }

    const selectedCategory = categories.find(
      (item) => String(item.id) === String(kategori),
    )

    if (!selectedCategory) {
      setFieldErrors({ kategori: 'Silakan pilih kategori yang tersedia.' })
      return
    }

    const payload = {
      kategori_id: Number(selectedCategory.id),
      jumlah: amount,
      catatan: catatan.trim().slice(0, MAX_CATATAN),
    }

    // Jika tanggal kosong, backend menetapkan tanggal hari ini
    if (tanggal) payload.tanggal = tanggal

    setSaving(true)

    try {
      const result = await createTransaction(payload)

      showNotice('success', result.message || 'Pengeluaran berhasil dicatat.')

      setNominal('')
      setKategori('')
      setTanggal('')
      setCatatan('')
      setFieldErrors({})

      // Perbarui "Pengeluaran Hari Ini" dan "Transaksi Terakhir"
      loadSide()
    } catch (error) {
      if (error.status === 401) {
        showNotice('error', 'Sesi login berakhir. Silakan login kembali.')
        onLogout?.()
        return
      }

      showNotice(
        'error',
        error.message || 'Transaksi gagal disimpan. Silakan coba kembali.',
      )
    } finally {
      setSaving(false)
    }
  }

  /* ---------- Data turunan untuk tampilan ---------- */

  const errorCount = Object.values(fieldErrors).filter(Boolean).length

  const amountValue = Number(nominal) || 0
  const selectedCategory = categories.find(
    (item) => String(item.id) === String(kategori),
  )
  const hasPreview = amountValue > 0

  /* =========================================
     TAMPILAN
  ========================================= */

  return (
    <AppLayout
      activePage="transaksi"
      user={user}
      onNavigate={onNavigate}
      onLogout={onLogout}
      className="transaction-layout"
    >
      <div className="app-workspace transaction-workspace">
        {notice && (
          <div className={`transaction-notice ${notice.type}`} role="status">
            {notice.message}
          </div>
        )}

        {/* ---------- HEADER ---------- */}
        <header className="transaction-header">
          <div className="transaction-breadcrumb">
            <img src={BreadcrumbImg} alt="" />
            {/* Area klik di atas ikon rumah + teks "Dashboard" */}
            <button
              type="button"
              className="transaction-breadcrumb-link"
              aria-label="Kembali ke Dashboard"
              onClick={() => onNavigate?.('dashboard')}
            />
          </div>

          <h1 className="transaction-sr-only">Catat Transaksi</h1>
          <p className="transaction-sr-only">
            Lengkapi data pengeluaranmu dengan benar
          </p>
          <img className="transaction-title-img" src={TitleRowImg} alt="" />

          <img
            className="transaction-illustration"
            src={CalendarIllustration}
            alt=""
            aria-hidden="true"
          />
        </header>

        <div className="transaction-content">
          {/* ---------- FORM ---------- */}
          <form
            className="transaction-card transaction-form"
            onSubmit={handleSubmit}
            noValidate
          >
            <div className="transaction-card-title">
              <span className="transaction-card-icon">
                <PlusSquareIcon />
              </span>
              <h2>Detail Transaksi</h2>
            </div>

            {errorCount > 0 && (
              <div className="transaction-banner" role="alert">
                <AlertIcon />
                <span>
                  Ada {errorCount} kolom yang perlu diperbaiki sebelum
                  transaksi disimpan
                </span>
              </div>
            )}

            {/* NOMINAL */}
            <section className="transaction-field">
              <div className="transaction-field-heading">
                <label htmlFor="transaction-amount">Nominal Uang</label>
                <span className="transaction-required">*Wajib diisi</span>
              </div>

              <div
                className={`transaction-amount ${
                  fieldErrors.nominal ? 'has-error' : ''
                }`}
              >
                <span className="transaction-currency">Rp</span>

                <input
                  id="transaction-amount"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="0"
                  value={formatThousands(nominal)}
                  onChange={handleNominalChange}
                  aria-invalid={Boolean(fieldErrors.nominal)}
                  aria-describedby={
                    fieldErrors.nominal ? 'transaction-amount-error' : undefined
                  }
                />
              </div>

              <FieldError
                id="transaction-amount-error"
                message={fieldErrors.nominal}
              />
            </section>

            {/* KATEGORI */}
            <section className="transaction-field">
              <div className="transaction-field-heading">
                <span className="transaction-label">Kategori Transaksi</span>
                <span className="transaction-hint">Pilih yang paling sesuai</span>
              </div>

              {loadingCategories ? (
                <TransactionCategorySkeleton />
              ) : categoryError ? (
                <p className="transaction-field-error" role="alert">
                  <AlertIcon />
                  <span>{categoryError}</span>
                </p>
              ) : (
                <div
                  className={`transaction-categories ${
                    fieldErrors.kategori ? 'has-error' : ''
                  }`}
                  role="group"
                  aria-label="Kategori transaksi"
                >
                  {categories.map((category) => {
                    const selected = String(category.id) === String(kategori)

                    return (
                      <button
                        key={category.id}
                        type="button"
                        className={`transaction-category ${
                          selected ? 'selected' : ''
                        }`}
                        aria-pressed={selected}
                        onClick={() => handleCategorySelect(category.id)}
                      >
                        <img
                          src={assetOf(category.label).icon}
                          alt=""
                          className="transaction-category-icon"
                          aria-hidden="true"
                        />
                        <span>{category.label}</span>
                      </button>
                    )
                  })}
                </div>
              )}

              <FieldError message={fieldErrors.kategori} />
            </section>

            {/* TANGGAL */}
            <section className="transaction-field">
              <div className="transaction-field-heading">
                <label htmlFor="transaction-date">Tanggal Transaksi</label>
                <span className="transaction-hint">Maksimal hari ini</span>
              </div>

              <DateControl
                id="transaction-date"
                value={tanggal}
                onChange={(iso) => {
                  setTanggal(iso)
                  clearError('tanggal')
                }}
                hasError={Boolean(fieldErrors.tanggal)}
                errorId="transaction-date-error"
              />

              <FieldError
                id="transaction-date-error"
                message={fieldErrors.tanggal}
              />
            </section>

            {/* DESKRIPSI */}
            <section className="transaction-field">
              <div className="transaction-field-heading">
                <label htmlFor="transaction-note">Deskripsi</label>

                <span
                  id="transaction-note-counter"
                  className={`transaction-counter ${
                    catatan.length >= MAX_CATATAN ? 'is-full' : ''
                  }`}
                  aria-live="polite"
                >
                  {catatan.length}/{MAX_CATATAN} karakter
                </span>
              </div>

              <div className="transaction-note">
                <span className="transaction-input-icon">
                  <DocumentIcon />
                </span>

                <textarea
                  id="transaction-note"
                  placeholder="Contoh: makan siang di warung"
                  value={catatan}
                  onChange={(event) => {
                    setCatatan(event.target.value)
                    clearError('catatan')}}
                  maxLength={NOTE_MAX}
                  rows={3}
                  aria-invalid={Boolean(fieldErrors.catatan)}
                  aria-describedby="transaction-note-error"
                />
              </div>
              <span
                className={`transaction-note-counter ${
                  catatan.length >= NOTE_MAX ? 'is-full' : ''
                }`}
                aria-live="polite"
              >
                {catatan.length}/{NOTE_MAX}
              </span>

              <FieldError id="transaction-note-error" message={fieldErrors.catatan} />
            </section>

            {/* TOMBOL */}
            <div className="transaction-actions">
              <button
                type="submit"
                className="transaction-save"
                disabled={saving}
              >
                <CheckIcon />
                {saving ? 'Menyimpan...' : 'Simpan Transaksi'}
              </button>

              <button
                type="button"
                className="transaction-reset"
                onClick={resetForm}
                disabled={saving}
              >
                <ResetIcon />
                Reset
              </button>
            </div>
          </form>

          {/* ---------- PANEL KANAN ---------- */}
          <aside className="transaction-side">
            {/* Pengeluaran hari ini */}
            <section className="transaction-card transaction-today">
              <span className="transaction-wallet">
                <img src={WalletIcon} alt="" aria-hidden="true" />
              </span>

              <div>
                <p>Pengeluaran Hari Ini</p>

                {loadingSide ? (
                  <span className="skeleton transaction-skeleton-amount" />
                ) : (
                  <strong className={todayTotal > 0 ? '' : 'is-empty'}>
                    {sideError ? '-' : formatRupiah(todayTotal)}
                  </strong>
                )}
              </div>
            </section>

            {/* Pratinjau */}
            <section
              className="transaction-card transaction-preview"
              aria-label="Pratinjau transaksi"
            >
              <div className="transaction-card-title small">
                <span className="transaction-card-icon">
                  <ReceiptIcon />
                </span>
                <h2>Pratinjau Transaksi</h2>
              </div>

              <p className="transaction-preview-label">Total pengeluaran</p>

              <strong
                className={`transaction-preview-amount ${
                  hasPreview ? '' : 'is-empty'
                }`}
              >
                {formatRupiah(amountValue)}
              </strong>

              {selectedCategory && (
                <span className="transaction-preview-chip">
                  <img
                    src={assetOf(selectedCategory.label).icon}
                    alt=""
                    aria-hidden="true"
                  />
                  {selectedCategory.label}
                </span>
              )}

              <dl className="transaction-preview-rows">
                <div>
                  <dt>Tanggal</dt>
                  <dd>{tanggal ? formatTanggal(tanggal) : '—'}</dd>
                </div>

                <div>
                  <dt>Deskripsi</dt>
                  <dd title={catatan.trim() || undefined}>
                    {catatan.trim() || '—'}
                  </dd>
                </div>
              </dl>
            </section>

            {/* Transaksi terakhir */}
            <section className="transaction-card transaction-recent">
              <div className="transaction-card-title small">
                <span className="transaction-card-icon">
                  <ClockIcon />
                </span>
                <h2>Transaksi Terakhir</h2>
              </div>

              {loadingSide ? (
                <ul className="transaction-recent-list" aria-busy="true">
                  {[0, 1, 2, 3].map((item) => (
                    <li key={item}>
                      <span className="skeleton transaction-skeleton-tile" />
                      <div className="transaction-recent-info">
                        <span className="skeleton transaction-skeleton-line" />
                        <span className="skeleton transaction-skeleton-line short" />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : sideError ? (
                <p className="transaction-recent-empty" role="alert">
                  Gagal memuat transaksi terakhir.
                </p>
              ) : recent.length === 0 ? (
                <p className="transaction-recent-empty">
                  belum ada catatan transaksi
                </p>
              ) : (
                <>
                  <ul className="transaction-recent-list">
                    {recent.map((item) => (
                      <li key={item.transaksi_id}>
                        <img
                          src={assetOf(item.nama_kategori).tile}
                          alt={item.nama_kategori}
                          className="transaction-recent-icon"
                        />

                        <div className="transaction-recent-info">
                          <strong>{item.catatan || item.nama_kategori}</strong>
                          <span>{formatTanggal(item.tanggal)}</span>
                        </div>

                        <span className="transaction-recent-amount">
                          {formatRupiah(item.jumlah)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    className="transaction-recent-link"
                    onClick={() => onNavigate?.('riwayat')}
                  >
                    Lihat semua riwayat
                    <ChevronRightIcon />
                  </button>
                </>
              )}
            </section>
          </aside>
        </div>
      </div>
    </AppLayout>
  )
}

export default TransactionsPage