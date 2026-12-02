import { useEffect, useMemo, useRef, useState } from 'react'

/* Aset desain: src/assets1/reminderassets */
import BreadcrumbImg from '../../assets1/reminderassets/Breadcrumb.png'
import AddButtonImg from '../../assets1/reminderassets/Tambah_pengingat.png'
import BellRinging from '../../assets1/reminderassets/bell_ringinh.png'
import EditIconTile from '../../assets1/reminderassets/icon_edit_pengingat.png'
import CalendarIcon from '../../assets1/reminderassets/calendar.png'
import RpPrefix from '../../assets1/reminderassets/prefix.png'
import TrashTile from '../../assets1/reminderassets/Hapus.png'
import EditSmallIcon from '../../assets1/reminderassets/icon.png'
import TrashWhiteIcon from '../../assets1/reminderassets/icon_hapus.png'
import DeleteModalIcon from '../../assets1/reminderassets/hapus_pengingat.png'
import DoneModalIcon from '../../assets1/reminderassets/tandai_selesai.png'

import TileNearest from '../../assets1/reminderassets/terdekat.png'
import TileTotal from '../../assets1/reminderassets/total_satu_bulan.png'
import TileDone from '../../assets1/reminderassets/selesai.png'
import TileMissed from '../../assets1/reminderassets/terlewat.png'

/* Pil kategori putih (tombol di form) */
import PillMakanan from '../../assets1/reminderassets/Makanan.png'
import PillTransportasi from '../../assets1/reminderassets/Transportasi.png'
import PillBelanja from '../../assets1/reminderassets/Belanja.png'
import PillTagihan from '../../assets1/reminderassets/Tagihan.png'
import PillHiburan from '../../assets1/reminderassets/Hiburan.png'
import PillLainnya from '../../assets1/reminderassets/Lainnya.png'

/* Pil kategori biru (kolom tabel) */
import BadgeMakanan from '../../assets1/reminderassets/makanan_blue.png'
import BadgeTransportasi from '../../assets1/reminderassets/transportasi_blue.png'
import BadgeBelanja from '../../assets1/reminderassets/belanja_blue.png'
import BadgeTagihan from '../../assets1/reminderassets/tagihan_blue.png'
import BadgeHiburan from '../../assets1/reminderassets/hiburan_blue.png'
import BadgeLainnya from '../../assets1/reminderassets/lainnya_blue.png'

import {
  getReminders,
  createReminder,
  updateReminder,
  completeReminder,
  deleteReminder,
} from '../../api/reminder.api'

import { getTransactionCategories } from '../../api/transaction.api'

import AppLayout from '../../components/layout/AppLayout'
import { ReminderCountSkeleton, ReminderTableSkeleton } from './ReminderSkeleton'
import './RemindersPage.css'

const NOTICE_DURATION = 3500
const SEARCH_DELAY = 350
// true = pengingat yang sudah terlewat tidak bisa ditandai selesai (tombol abu-abu)
const BLOCK_OVERDUE_COMPLETE = true
// true = tanggal pengingat boleh hari ini; false = harus mulai besok
const ALLOW_TODAY = true
// Batas panjang deskripsi (karakter)
const DESCRIPTION_MAX = 50
// Rentang bulan (filter) dan tanggal (form): +/- sekian tahun dari sekarang
const MONTH_RANGE_YEARS = 2

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April',
  'Mei', 'Juni', 'Juli', 'Agustus',
  'September', 'Oktober', 'November', 'Desember',
]

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
]
const WEEKDAYS_ID = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

const EMPTY_SUMMARY = { terdekat: 0, total: 0, selesai: 0, terlewat: 0 }
const EMPTY_FORM = { deskripsi: '', kategori_id: '', jumlah: '', tanggal: '' }

const FILTERS = [
  { id: 'semua', label: 'Semua' },
  { id: 'terdekat', label: 'Terdekat' },
  { id: 'terlewat', label: 'Terlewat' },
  { id: 'selesai', label: 'Selesai' },
]

// Ambang "terdekat" mengikuti backend (reminder.service.js): kurang dari 3 hari
const SUMMARY_CARDS = [
  { key: 'terdekat', filter: 'terdekat', icon: TileNearest, title: 'Terdekat', note: '< 3 hari' },
  { key: 'total', filter: 'semua', icon: TileTotal, title: 'Total satu bulan', note: 'Semua pengingat' },
  { key: 'selesai', filter: 'selesai', icon: TileDone, title: 'Selesai', note: 'Sudah ditandai selesai' },
  { key: 'terlewat', filter: 'terlewat', icon: TileMissed, title: 'Terlewat', note: 'Belum ditandai selesai' },
]

// nama kategori (huruf kecil) -> gambar pil dari desain
const TABLE_BADGES = {
  makanan: BadgeMakanan,
  transportasi: BadgeTransportasi,
  belanja: BadgeBelanja,
  tagihan: BadgeTagihan,
  hiburan: BadgeHiburan,
  lainnya: BadgeLainnya,
}

const FORM_PILLS = {
  makanan: PillMakanan,
  transportasi: PillTransportasi,
  belanja: PillBelanja,
  tagihan: PillTagihan,
  hiburan: PillHiburan,
  lainnya: PillLainnya,
}

// Urutan tombol kategori di form (sesuai desain)
const CATEGORY_ORDER = ['makanan', 'transportasi', 'belanja', 'tagihan', 'hiburan', 'lainnya']

/* =========================================
   FUNGSI BANTU
========================================= */

const keyOf = (name) => String(name || '').trim().toLowerCase()

const pad = (n) => String(n).padStart(2, '0')

// Date -> "YYYY-MM-DD" memakai waktu lokal (bukan UTC)
function toISODate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

// "YYYY-MM-DD" -> Date lokal
function parseISODate(value) {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

function getToday() {
  return toISODate(new Date())
}

// Tanggal paling awal yang boleh dipilih untuk pengingat
function getMinDate() {
  const date = new Date()
  if (!ALLOW_TODAY) date.setDate(date.getDate() + 1)
  return toISODate(date)
}

// Tanggal paling akhir yang boleh dipilih (selaras dengan rentang filter bulan)
function getMaxDate() {
  return `${new Date().getFullYear() + MONTH_RANGE_YEARS}-12-31`
}

function formatDate(value) {
  if (!value) return '-'
  const [year, month, day] = String(value).slice(0, 10).split('-')
  return `${day}/${month}/${year}`
}

function formatNominal(value) {
  return `Rp ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Number(value) || 0)}`
}

// Merapikan input nominal: hanya angka, titik ribuan otomatis
function formatNumberInput(value) {
  const text = String(value)
  // Karakter non-angka dibiarkan terlihat agar validasi bisa mendeteksinya.
  if (text && !/^[\d.]+$/.test(text)) return text
  const number = text.replace(/[^\d]/g, '')
  if (!number) return ''
  return new Intl.NumberFormat('id-ID').format(Number(number))
}

function parseRawNumber(value) {
  return Number(String(value).replace(/[^\d]/g, ''))
}

function buildEditForm(item) {
  return {
    tanggal: String(item.tanggal || '').slice(0, 10),
    deskripsi: item.deskripsi || '',
    kategori_id: item.kategori_id != null ? String(item.kategori_id) : '',
    jumlah: formatNumberInput(String(Math.round(Number(item.jumlah) || 0))),
  }
}

function getCategories(result) {
  const candidates = [
    result?.data?.categories, result?.data?.kategori, result?.data?.kategoris,
    result?.categories, result?.kategori, result?.data,
  ]
  return candidates.find(Array.isArray) || []
}

const getCategoryId = (item) => item.kategori_id ?? item.category_id ?? item.id
const getCategoryName = (item) => item.nama_kategori ?? item.nama ?? item.name ?? ''

function getEmptyMessage(filter, searching) {
  if (searching) return 'Pengingat tidak ditemukan'
  if (filter === 'terlewat') return 'Tidak ada pengingat yang terlewat'
  if (filter === 'selesai') return 'Belum ada pengingat yang selesai'
  if (filter === 'terdekat') return 'Tidak ada pengingat dalam waktu terdekat'
  return 'Belum ada pengingat pada bulan ini'
}

/* =========================================
   IKON (SVG kecil yang tidak ada di aset)
========================================= */

const iconProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: 'false',
}

const SearchIcon = () => <svg {...iconProps}><circle cx="10.8" cy="10.8" r="7" /><path d="m16 16 5 5" /></svg>
const ChevronDown = () => <svg {...iconProps}><path d="m6 9 6 6 6-6" /></svg>
const ChevronLeft = () => <svg {...iconProps} strokeWidth="2"><path d="m15 6-6 6 6 6" /></svg>
const ChevronRight = () => <svg {...iconProps} strokeWidth="2"><path d="m9 6 6 6-6 6" /></svg>
const CheckIcon = () => <svg {...iconProps} strokeWidth="2.2"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
const ResetIcon = () => <svg {...iconProps}><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
const CloseIcon = () => <svg {...iconProps} strokeWidth="2.2"><path d="M6 6l12 12M18 6 6 18" /></svg>
const ListIcon = () => <svg {...iconProps}><rect x="3.5" y="3.5" width="17" height="17" rx="3" /><path d="M8 8.5h.01M8 12h.01M8 15.5h.01M11.5 8.5h5M11.5 12h5M11.5 15.5h5" /></svg>
const DocIcon = () => <svg {...iconProps}><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></svg>

/* =========================================
   BADGE KATEGORI DI TABEL
========================================= */

function CategoryBadge({ name }) {
  const badge = TABLE_BADGES[keyOf(name)]
  if (badge) return <img className="reminder-badge-image" src={badge} alt={name} />
  return <span className="reminder-badge-text">{name || '-'}</span>
}

/* =========================================
   MODAL KONFIRMASI (hapus / tandai selesai)
========================================= */

function ConfirmModal({ variant, title, message, confirmLabel, busy, onCancel, onConfirm }) {
  useEffect(() => {
    function handleKey(event) {
      if (event.key === 'Escape' && !busy) onCancel()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [busy, onCancel])

  return (
    <div className="reminder-overlay" onClick={() => { if (!busy) onCancel() }}>
      <div
        className="reminder-confirm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="reminder-confirm-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="reminder-modal-close"
          aria-label="Tutup"
          onClick={onCancel}
          disabled={busy}
        >
          <CloseIcon />
        </button>

        <img
          className="reminder-confirm-icon"
          src={variant === 'danger' ? DeleteModalIcon : DoneModalIcon}
          alt=""
        />
        <h2 id="reminder-confirm-title">{title}</h2>
        <p>{message}</p>

        <div className="reminder-confirm-buttons">
          <button type="button" className="reminder-btn-cancel" onClick={onCancel} disabled={busy}>
            Batal
          </button>
          <button
            type="button"
            className={`reminder-btn-confirm ${variant}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? (
              'Memproses...'
            ) : (
              <>
                {variant === 'danger' ? <img src={TrashWhiteIcon} alt="" /> : <CheckIcon />}
                {confirmLabel}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

/* =========================================
   POP-UP: PEMILIH BULAN & KALENDER
========================================= */

// Menutup pop-up saat klik di luar atau tekan Escape
function useDismiss(ref, open, onClose) {
  useEffect(() => {
    if (!open) return undefined

    function handlePointerDown(event) {
      if (ref.current && !ref.current.contains(event.target)) onClose()
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        // Jangan ikut menutup modal form di belakangnya
        event.stopPropagation()
        onClose()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, ref, onClose])
}

// Filter bulan di toolbar
function MonthPicker({ value, onChange }) {
  const nowYear = new Date().getFullYear()
  const minYear = nowYear - MONTH_RANGE_YEARS
  const maxYear = nowYear + MONTH_RANGE_YEARS
  const currentMonth = getToday().slice(0, 7)

  const selectedYear = Number(value.slice(0, 4))
  const selectedIndex = Number(value.slice(5, 7)) - 1

  const [open, setOpen] = useState(false)
  const [viewYear, setViewYear] = useState(selectedYear)
  const ref = useRef(null)

  useDismiss(ref, open, () => setOpen(false))

  function toggle() {
    if (!open) setViewYear(selectedYear)
    setOpen((previous) => !previous)
  }

  function pick(month) {
    onChange(month)
    setOpen(false)
  }

  return (
    <div className={`reminder-month ${open ? 'is-open' : ''}`} ref={ref}>
      <img src={CalendarIcon} alt="" />

      <button
        type="button"
        className="reminder-month-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Pilih bulan, saat ini ${MONTH_NAMES[selectedIndex]} ${selectedYear}`}
        onClick={toggle}
      >
        {MONTH_NAMES[selectedIndex]} {selectedYear}
      </button>

      <span className="reminder-month-arrow"><ChevronDown /></span>

      {open && (
        <div className="reminder-popover" role="dialog" aria-label="Pilih bulan">
          <div className="reminder-pop-head">
            <button
              type="button"
              className="reminder-pop-nav"
              aria-label="Tahun sebelumnya"
              disabled={viewYear <= minYear}
              onClick={() => setViewYear((year) => year - 1)}
            >
              <ChevronLeft />
            </button>

            <strong>{viewYear}</strong>

            <button
              type="button"
              className="reminder-pop-nav"
              aria-label="Tahun berikutnya"
              disabled={viewYear >= maxYear}
              onClick={() => setViewYear((year) => year + 1)}
            >
              <ChevronRight />
            </button>
          </div>

          <div className="reminder-month-grid">
            {MONTH_SHORT.map((name, index) => {
              const month = `${viewYear}-${pad(index + 1)}`
              const selected = viewYear === selectedYear && index === selectedIndex

              return (
                <button
                  key={month}
                  type="button"
                  className={`reminder-month-cell ${selected ? 'selected' : ''} ${
                    month === currentMonth ? 'current' : ''
                  }`}
                  aria-pressed={selected}
                  aria-label={`${MONTH_NAMES[index]} ${viewYear}`}
                  onClick={() => pick(month)}
                >
                  {name}
                </button>
              )
            })}
          </div>

          <div className="reminder-pop-foot">
            <button type="button" className="reminder-pop-link" onClick={() => pick(currentMonth)}>
              Bulan ini
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// Tanggal pengingat: hanya hari ini / mendatang (lihat minDate)
// keepDate: tanggal asli saat edit, tetap boleh dipertahankan walau sudah lewat
function ReminderDatePicker({ id, value, onChange, hasError, minDate, maxDate, keepDate }) {
  const today = getToday()
  const monthIndex = (iso) => {
    const date = parseISODate(iso)
    return date.getFullYear() * 12 + date.getMonth()
  }

  const minIndex = Math.min(monthIndex(minDate), keepDate ? monthIndex(keepDate) : Infinity)
  const maxIndex = monthIndex(maxDate)

  const [open, setOpen] = useState(false)
  const [viewIndex, setViewIndex] = useState(monthIndex(minDate))
  const ref = useRef(null)

  useDismiss(ref, open, () => setOpen(false))

  function toggle() {
    if (!open) setViewIndex(monthIndex(value || minDate))
    setOpen((previous) => !previous)
  }

  function pick(iso) {
    onChange(iso)
    setOpen(false)
  }

  const viewYear = Math.floor(viewIndex / 12)
  const viewMonth = viewIndex % 12

  // Grid: minggu dimulai Senin
  const offset = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
  const cells = [
    ...Array(offset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ]

  return (
    <div className="reminder-datepicker" ref={ref}>
      <button
        id={id}
        type="button"
        className={`reminder-input-box reminder-date-trigger ${open ? 'is-open' : ''} ${
          hasError ? 'is-invalid' : ''
        }`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={toggle}
      >
        <img src={CalendarIcon} alt="" />
        <span className={value ? '' : 'is-placeholder'}>
          {value ? formatDate(value) : 'dd/mm/yyyy'}
        </span>
      </button>

      {open && (
        <div className="reminder-popover" role="dialog" aria-label="Pilih tanggal pengingat">
          <div className="reminder-pop-head">
            <button
              type="button"
              className="reminder-pop-nav"
              aria-label="Bulan sebelumnya"
              disabled={viewIndex <= minIndex}
              onClick={() => setViewIndex((index) => index - 1)}
            >
              <ChevronLeft />
            </button>

            <strong>{MONTH_NAMES[viewMonth]} {viewYear}</strong>

            <button
              type="button"
              className="reminder-pop-nav"
              aria-label="Bulan berikutnya"
              disabled={viewIndex >= maxIndex}
              onClick={() => setViewIndex((index) => index + 1)}
            >
              <ChevronRight />
            </button>
          </div>

          <div className="reminder-cal-grid reminder-cal-weekdays">
            {WEEKDAYS_ID.map((name) => <span key={name}>{name}</span>)}
          </div>

          <div className="reminder-cal-grid">
            {cells.map((day, index) => {
              if (!day) return <span key={`empty-${index}`} />

              const iso = `${viewYear}-${pad(viewMonth + 1)}-${pad(day)}`
              const disabled = (iso < minDate && iso !== keepDate) || iso > maxDate
              const selected = iso === value

              return (
                <button
                  key={iso}
                  type="button"
                  className={`reminder-cal-day ${selected ? 'selected' : ''} ${
                    iso === today ? 'today' : ''
                  }`}
                  disabled={disabled}
                  aria-pressed={selected}
                  aria-label={formatDate(iso)}
                  onClick={() => pick(iso)}
                >
                  {day}
                </button>
              )
            })}
          </div>

          <div className="reminder-pop-foot">
            <button type="button" className="reminder-pop-link" onClick={() => pick(minDate)}>
              {ALLOW_TODAY ? 'Hari ini' : 'Besok'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/* =========================================
   HALAMAN PENGINGAT
========================================= */

function RemindersPage({ user, onLogout, onNavigate }) {
  const [reminders, setReminders] = useState([])
  const [summary, setSummary] = useState(EMPTY_SUMMARY)
  const [categories, setCategories] = useState([])
  const [selectedMonth, setSelectedMonth] = useState('')
  const [activeFilter, setActiveFilter] = useState('semua')
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [hasLoaded, setHasLoaded] = useState(false)
  const hasLoadedRef = useRef(false)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [notice, setNotice] = useState(null)
  const noticeTimer = useRef(null)
  const [confirmTarget, setConfirmTarget] = useState(null)
  const [actionBusy, setActionBusy] = useState(false)

  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [editTarget, setEditTarget] = useState(null) // null = form buat baru
  const [formError, setFormError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const activeMonth = selectedMonth || getToday().slice(0, 7)
  const minDate = getMinDate()
  const maxDate = getMaxDate()
  // Saat edit, tanggal asli boleh dipertahankan walau sudah lewat
  const keepDate = editTarget ? String(editTarget.tanggal || '').slice(0, 10) : ''

  function showNotice(message, type = 'danger') {
    window.clearTimeout(noticeTimer.current)
    setNotice({ message, type })
    noticeTimer.current = window.setTimeout(() => setNotice(null), NOTICE_DURATION)
  }

  useEffect(() => () => window.clearTimeout(noticeTimer.current), [])

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), SEARCH_DELAY)
    return () => window.clearTimeout(timer)
  }, [search])

  /* Kategori untuk tombol di form */
  useEffect(() => {
    let cancelled = false
    async function loadCategories() {
      try {
        const result = await getTransactionCategories()
        const rows = getCategories(result)
        if (!cancelled) {
          setCategories(
            rows
              .map((item) => ({ id: getCategoryId(item), name: getCategoryName(item) }))
              .filter((item) => item.id != null && item.name),
          )
        }
      } catch (err) {
        console.error('Gagal mengambil kategori:', err)
      }
    }
    loadCategories()
    return () => { cancelled = true }
  }, [])

  /* Daftar pengingat + ringkasan */
  useEffect(() => {
    let cancelled = false
    async function loadReminders() {
      setLoading(true)
      setError('')
      try {
        // Skeleton tampil minimal 500 ms, hanya pada pemuatan pertama
        const minimumLoading = hasLoadedRef.current
          ? null
          : new Promise((resolve) => setTimeout(resolve, 500))

        const [result] = await Promise.all([
          getReminders({
            bulan: activeMonth,
            tanggal: getToday(),
            filter: activeFilter,
            search: debouncedSearch,
          }),
          minimumLoading,
        ])
        if (cancelled) return
        setReminders(Array.isArray(result?.reminders) ? result.reminders : [])
        setSummary({ ...EMPTY_SUMMARY, ...(result?.ringkasan || {}) })
      } catch (err) {
        if (cancelled) return
        if (err.status === 401) { onLogout?.(); return }
        setReminders([])
        setSummary(EMPTY_SUMMARY)
        setError(err.message || 'Gagal memuat daftar pengingat.')
      } finally {
        if (!cancelled) {
          hasLoadedRef.current = true
          setHasLoaded(true)
          setLoading(false)
        }
      }
    }
    loadReminders()
    return () => { cancelled = true }
  }, [activeMonth, activeFilter, debouncedSearch, refreshKey, onLogout])

  const sortedReminders = useMemo(() => (
    [...reminders].sort((a, b) => {
      const overdue = Number(Boolean(a.terlewat)) - Number(Boolean(b.terlewat))
      if (overdue !== 0) return overdue
      return String(a.tanggal).localeCompare(String(b.tanggal))
    })
  ), [reminders])

  // Tombol kategori form: urut sesuai desain, kategori tak dikenal di akhir
  const formCategories = useMemo(() => {
    const rank = (name) => {
      const i = CATEGORY_ORDER.indexOf(keyOf(name))
      return i === -1 ? CATEGORY_ORDER.length : i
    }
    return [...categories].sort((a, b) => rank(a.name) - rank(b.name))
  }, [categories])

  /* ---------- Konfirmasi hapus / selesai ---------- */

  function closeConfirm() {
    if (!actionBusy) setConfirmTarget(null)
  }

  async function handleConfirm() {
    if (!confirmTarget) return
    const { type, item } = confirmTarget
    if (type === 'delete' && item.status === 'selesai') {
      setConfirmTarget(null)
      return
    }

    setActionBusy(true)
    try {
      if (type === 'delete') {
        await deleteReminder(item.pengingat_id)
        showNotice('Pengingat berhasil dihapus', 'danger')
      } else {
        await completeReminder(item.pengingat_id)
        showNotice('Pengingat berhasil ditandai selesai', 'success')
      }
      setConfirmTarget(null)
      setRefreshKey((key) => key + 1)
    } catch (err) {
      if (err.status === 401) { onLogout?.(); return }
      if (err.status === 404 || err.status === 409) {
        setConfirmTarget(null)
        setRefreshKey((key) => key + 1)
      }
      showNotice(err.message || 'Aksi gagal dilakukan.', 'danger')
    } finally {
      setActionBusy(false)
    }
  }

  /* ---------- Form buat / edit ---------- */

  function openForm() {
    setEditTarget(null)
    setForm(EMPTY_FORM)
    setFormError('')
    setFieldErrors({})
    setShowForm(true)
  }

  function openEdit(item) {
    if (item.status === 'selesai') return

    setEditTarget(item)
    setForm(buildEditForm(item))
    setFormError('')
    setFieldErrors({})
    setShowForm(true)
  }

  // Reset: form baru dikosongkan, form edit kembali ke data awal
  function resetForm() {
    setForm(editTarget ? buildEditForm(editTarget) : EMPTY_FORM)
    setFormError('')
    setFieldErrors({})
  }

  function closeForm() {
    if (!saving) setShowForm(false)
  }

  useEffect(() => {
    if (!showForm) return undefined
    function handleKey(event) {
      if (event.key === 'Escape' && !saving) setShowForm(false)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [showForm, saving])

  function setField(name, value) {
    setForm((previous) => ({ ...previous, [name]: value }))
    setFieldErrors((previous) => ({ ...previous, [name]: false }))
    if (formError) setFormError('')
  }

  function handleFormChange(event) {
    const { name, value } = event.target
    setField(name, name === 'jumlah' ? formatNumberInput(value) : value)
  }

  async function handleSubmit(event) {
    event.preventDefault()

    const missing = {
      tanggal: !form.tanggal,
      deskripsi: !form.deskripsi.trim(),
      kategori_id: !form.kategori_id,
      jumlah: !String(form.jumlah).trim(),
    }
    const LABELS = { tanggal: 'Tanggal', deskripsi: 'Deskripsi', kategori_id: 'Kategori', jumlah: 'Nominal' }
    const emptyFields = Object.keys(missing).filter((key) => missing[key])

    if (emptyFields.length > 0) {
      setFieldErrors(missing)
      setFormError(
        emptyFields.length === 1
          ? `${LABELS[emptyFields[0]]} tidak boleh kosong`
          : 'Kolom tidak boleh kosong',
      )
      return
    }

    // Tanggal harus hari ini / mendatang (tanggal asli saat edit boleh dipertahankan)
    if (form.tanggal !== keepDate && form.tanggal < minDate) {
      setFieldErrors({ tanggal: true })
      setFormError(
        ALLOW_TODAY
          ? 'Tanggal pengingat tidak boleh sebelum hari ini'
          : 'Tanggal pengingat harus setelah hari ini',
      )
      return
    }

    if (form.tanggal > maxDate) {
      setFieldErrors({ tanggal: true })
      setFormError('Tanggal pengingat terlalu jauh dari hari ini')
      return
    }

    // Validasi sebelum diubah ke angka murni, agar "gocap" tidak diam-diam jadi 0.
    if (!/^[\d.]+$/.test(String(form.jumlah).trim())) {
      setFieldErrors({ jumlah: true })
      setFormError('Nominal harus berupa angka')
      return
    }

    const rawJumlah = parseRawNumber(form.jumlah)
    if (!Number.isFinite(rawJumlah) || rawJumlah <= 0) {
      setFieldErrors({ jumlah: true })
      setFormError('Nominal harus lebih dari 0')
      return
    }

    if (form.deskripsi.trim().length > DESCRIPTION_MAX) {
      setFieldErrors({ deskripsi: true })
      setFormError(`Deskripsi maksimal ${DESCRIPTION_MAX} karakter`)
      return
    }

    setSaving(true)
    setFormError('')
    setFieldErrors({})

    const isEditing = Boolean(editTarget)

    try {
      const payload = {
        deskripsi: form.deskripsi.trim(),
        kategori_id: Number(form.kategori_id),
        jumlah: rawJumlah,
        tanggal: form.tanggal,
      }

      if (isEditing) await updateReminder(editTarget.pengingat_id, payload)
      else await createReminder(payload)

      setShowForm(false)
      setEditTarget(null)
      showNotice(isEditing ? 'Pengingat berhasil diubah' : 'Pengingat berhasil disimpan', 'success')

      // Pindah ke bulan pengingat tersebut supaya langsung terlihat
      const newMonth = form.tanggal.slice(0, 7)
      if (newMonth !== activeMonth) setSelectedMonth(newMonth)
      setActiveFilter('semua')
      setSearch('')
      setDebouncedSearch('')
      setRefreshKey((key) => key + 1)
    } catch (err) {
      if (err.status === 401) { onLogout?.(); return }
      setFormError(err.message || 'Gagal menyimpan pengingat.')
    } finally {
      setSaving(false)
    }
  }

  const isSearching = Boolean(debouncedSearch.trim())
  const showEmpty = !error && !loading && sortedReminders.length === 0
  const showSkeleton = !error && loading && sortedReminders.length === 0

  return (
    <AppLayout
      activePage="pengingat"
      user={user}
      onNavigate={onNavigate}
      onLogout={onLogout}
      className="reminder-layout"
    >
      <div className="app-workspace reminder-workspace">
        <main className="reminder-main">
          {/* HEADER */}
          <header className="reminder-header">
            <div className="reminder-breadcrumb">
              <img src={BreadcrumbImg} alt="" />
              {/* Area klik di atas ikon rumah + teks "Dashboard" */}
              <button
                type="button"
                className="reminder-breadcrumb-link"
                aria-label="Kembali ke Dashboard"
                onClick={() => onNavigate?.('dashboard')}
              />
            </div>

            <div className="reminder-title-row">
              <div className="reminder-title">
                <img className="reminder-title-icon" src={BellRinging} alt="" />
                <div>
                  <h1>Halaman Pengingat Transaksi</h1>
                  <p>Buat pengingat untuk pengeluaranmu ke depan</p>
                </div>
              </div>

              <button
                type="button"
                className="reminder-add-button"
                aria-label="Tambah pengingat"
                onClick={openForm}
                disabled={saving}
              >
                <img src={AddButtonImg} alt="" />
              </button>
            </div>
          </header>

          {notice && (
            <div className={`reminder-notice ${notice.type}`} role="status" aria-live="polite">
              {notice.message}
            </div>
          )}

          {/* KARTU RINGKASAN */}
          <section className="reminder-summary" aria-label="Ringkasan pengingat">
            {SUMMARY_CARDS.map((card) => {
              const count = Number(summary[card.key]) || 0
              return (
                <button
                  key={card.key}
                  type="button"
                  className="reminder-summary-card"
                  onClick={() => setActiveFilter(card.filter)}
                >
                  <img className="reminder-summary-icon" src={card.icon} alt="" />
                  <span className="reminder-summary-text">
                    {hasLoaded ? <strong>{count}</strong> : <ReminderCountSkeleton />}
                    <b>{card.title}</b>
                    <small>{card.note}</small>
                  </span>
                </button>
              )
            })}
          </section>

          {/* TOOLBAR: cari, bulan, filter */}
          <section className="reminder-toolbar">
            <div className="reminder-toolbar-left">
              <label className="reminder-search">
                <SearchIcon />
                <input
                  type="text"
                  placeholder="Cari pengingat..."
                  aria-label="Cari pengingat"
                  value={search}
                  maxLength={100}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>

              <MonthPicker value={activeMonth} onChange={setSelectedMonth} />
            </div>

            <div className="reminder-filters" role="group" aria-label="Filter pengingat">
              {FILTERS.map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  aria-pressed={activeFilter === filter.id}
                  className={activeFilter === filter.id ? 'selected' : ''}
                  onClick={() => setActiveFilter(filter.id)}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </section>

          {/* DAFTAR PENGINGAT */}
          <section className="reminder-list-card">
            <h2 className="reminder-list-title"><ListIcon /> Daftar Pengingat</h2>

            <div className={`reminder-table-wrapper ${loading && !showSkeleton ? 'is-loading' : ''}`}>
              <table className="reminder-table">
                <thead>
                  <tr>
                    <th className="col-date">Tanggal</th>
                    <th className="col-desc">Deskripsi</th>
                    <th className="col-cat">Kategori</th>
                    <th className="col-amount">Nominal</th>
                    <th className="col-action">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {showSkeleton && <ReminderTableSkeleton />}

                  {sortedReminders.map((item) => {
                    const isDone = item.status === 'selesai'
                    const blocked = !isDone && BLOCK_OVERDUE_COMPLETE && Boolean(item.terlewat)
                    const doneClass = isDone ? 'is-done' : blocked ? 'is-blocked' : ''

                    return (
                      <tr key={item.pengingat_id}>
                        <td className="col-date">{formatDate(item.tanggal)}</td>
                        <td className="col-desc">
                          <div className="reminder-description" title={item.deskripsi}>
                            {item.deskripsi}
                          </div>
                        </td>
                        <td className="col-cat"><CategoryBadge name={item.nama_kategori} /></td>
                        <td className="col-amount">{formatNominal(item.jumlah)}</td>
                        <td className="col-action">
                          <div className="reminder-actions">
                            <button
                              type="button"
                              className={`reminder-done-button ${doneClass}`}
                              disabled={isDone || blocked}
                              onClick={() => setConfirmTarget({ type: 'complete', item })}
                            >
                              <CheckIcon /> Selesai
                            </button>
                            {!isDone && (
                              <>
                                <button
                                  type="button"
                                  className="reminder-icon-button"
                                  aria-label="Hapus pengingat"
                                  onClick={() => setConfirmTarget({ type: 'delete', item })}
                                >
                                  <img src={TrashTile} alt="" />
                                </button>
                                <button
                                  type="button"
                                  className="reminder-icon-button reminder-edit-button"
                                  aria-label="Ubah pengingat"
                                  onClick={() => openEdit(item)}
                                >
                                  <img src={EditSmallIcon} alt="" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>

              {error && <div className="reminder-empty error">{error}</div>}
              {showEmpty && <div className="reminder-empty">{getEmptyMessage(activeFilter, isSearching)}</div>}
            </div>
          </section>
        </main>
      </div>

      {/* MODAL HAPUS / TANDAI SELESAI */}
      {confirmTarget && (
        <ConfirmModal
          variant={confirmTarget.type === 'delete' ? 'danger' : 'success'}
          title={confirmTarget.type === 'delete' ? 'Hapus Pengingat' : 'Tandai Selesai'}
          message={
            confirmTarget.type === 'delete'
              ? 'Tindakan menghapus tidak dapat dikembalikan. Apakah kamu yakin?'
              : 'Apakah kamu yakin sudah menyelesaikan pengeluaran ini?'
          }
          confirmLabel={confirmTarget.type === 'delete' ? 'Hapus' : 'Selesai'}
          busy={actionBusy}
          onCancel={closeConfirm}
          onConfirm={handleConfirm}
        />
      )}

      {/* MODAL FORM BUAT / EDIT */}
      {showForm && (
        <div className="reminder-overlay" onClick={closeForm}>
          <div
            className="reminder-form-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reminder-form-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="reminder-form-header">
              <img
                className="reminder-form-icon"
                src={editTarget ? EditIconTile : BellRinging}
                alt=""
              />
              <div className="reminder-form-heading">
                <h2 id="reminder-form-title">
                  {editTarget ? 'Edit Pengingat' : 'Buat Pengingat Baru'}
                </h2>
                <p>{editTarget ? 'Ubah data pengingat' : 'Isi detail pengeluaran yang ingin kamu ingat'}</p>
              </div>
              <button
                type="button"
                className="reminder-modal-close is-inline"
                aria-label="Tutup"
                onClick={closeForm}
                disabled={saving}
              >
                <CloseIcon />
              </button>
            </div>

            <form className="reminder-form" onSubmit={handleSubmit} noValidate>
              {/* Tanggal */}
              <div className="reminder-field">
                <div className="reminder-field-label">
                  <label htmlFor="reminder-date">Tanggal Pengingat</label>
                  <span>*Wajib diisi</span>
                </div>
                <ReminderDatePicker
                  id="reminder-date"
                  value={form.tanggal}
                  onChange={(iso) => setField('tanggal', iso)}
                  hasError={Boolean(fieldErrors.tanggal)}
                  minDate={minDate}
                  maxDate={maxDate}
                  keepDate={keepDate}
                />
              </div>

              {/* Deskripsi */}
              <div className="reminder-field">
                <div className="reminder-field-label">
                  <label htmlFor="reminder-desc">Deskripsi</label>
                  <span>*Wajib diisi</span>
                </div>
                <div className={`reminder-input-box ${fieldErrors.deskripsi ? 'is-invalid' : ''}`}>
                  <span className="reminder-input-icon"><DocIcon /></span>
                  <input
                    id="reminder-desc"
                    name="deskripsi"
                    type="text"
                    maxLength={DESCRIPTION_MAX}
                    placeholder="Contoh: listrik PLN"
                    value={form.deskripsi}
                    onChange={handleFormChange}
                  />
                </div>
                <span
                  className={`reminder-counter ${
                    form.deskripsi.length >= DESCRIPTION_MAX ? 'is-full' : ''
                  }`}
                  aria-live="polite"
                >
                  {form.deskripsi.length}/{DESCRIPTION_MAX}
                </span>
              </div>

              {/* Kategori */}
              <div className="reminder-field">
                <div className="reminder-field-label">
                  <span className="reminder-label-text" id="reminder-cat-label">Kategori</span>
                  <span>*Wajib dipilih</span>
                </div>
                <div
                  className={`reminder-category-grid ${fieldErrors.kategori_id ? 'is-invalid' : ''}`}
                  role="radiogroup"
                  aria-labelledby="reminder-cat-label"
                >
                  {formCategories.map((category) => {
                    const pill = FORM_PILLS[keyOf(category.name)]
                    const selected = String(category.id) === String(form.kategori_id)
                    return (
                      <button
                        key={category.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={category.name}
                        className={`reminder-category-option ${selected ? 'is-selected' : ''}`}
                        onClick={() => setField('kategori_id', String(category.id))}
                      >
                        {pill ? <img src={pill} alt="" /> : <span>{category.name}</span>}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Nominal */}
              <div className="reminder-field">
                <div className="reminder-field-label">
                  <label htmlFor="reminder-amount">Nominal</label>
                  <span>*Wajib diisi</span>
                </div>
                <div className={`reminder-nominal-box ${fieldErrors.jumlah ? 'is-invalid' : ''}`}>
                  <img src={RpPrefix} alt="Rp" />
                  <input
                    id="reminder-amount"
                    name="jumlah"
                    type="text"
                    inputMode="numeric"
                    placeholder="10.000"
                    value={form.jumlah}
                    onChange={handleFormChange}
                  />
                </div>
              </div>

              {formError && (
                <p className="reminder-form-error" role="alert">{formError}</p>
              )}

              <div className="reminder-form-buttons">
                <button type="submit" className="reminder-form-save" disabled={saving}>
                  {saving ? 'Menyimpan...' : (
                    <>
                      <CheckIcon />
                      {editTarget ? 'Simpan Perubahan' : 'Simpan Pengingat'}
                    </>
                  )}
                </button>
                <button type="button" className="reminder-form-reset" onClick={resetForm} disabled={saving}>
                  <ResetIcon /> Reset
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  )
}

export default RemindersPage