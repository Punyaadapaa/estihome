import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRightIcon,
  BathIcon,
  BookmarkIcon,
  BrandMarkIcon,
  BuildingIcon,
  ChallengeNavIcon,
  ChartIcon,
  DotsIcon,
  GridNavIcon,
  HomeBadgeIcon,
  InsightNavIcon,
  LandIcon,
  ResetIcon,
  RoomIcon,
  ShuffleIcon,
  SlidersIcon,
} from './components/Icons'

// Same-origin by default through the Vite proxy; set VITE_API_BASE for a direct URL
const API = import.meta.env.VITE_API_BASE ?? ''

const NAV_ITEMS = [
  { id: 'Taksir', title: 'Taksir Harga', icon: GridNavIcon },
  { id: 'Tantang Model', title: 'Tantang Model', icon: ChallengeNavIcon },
  { id: 'Insight', title: 'Insight Model', icon: InsightNavIcon },
]

const REGIONS = ['Tebet', 'Jakarta Selatan']

// Initial house specs, also used by the reset button
const DEFAULTS = { lt: 165, lb: 217, kt: 4, km: 3, garasi: true, wilayah: 'Tebet' }

const toB = (value) => value / 1e9

const bil = (value, digits = 2) =>
  value.toLocaleString('id-ID', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })

const rupiah = (value) => `Rp ${bil(toB(value))} M`

const signed = (value) =>
  `${value >= 0 ? '+' : '−'}Rp ${bil(Math.abs(toB(value)))} M`

const signedPct = (value) =>
  `${value >= 0 ? '+' : '−'}${Math.abs(value).toFixed(1).replace('.', ',')}%`

function StatusScreen({ title, detail, onRetry, wakeUrl }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#18191C] p-6">
      <div className="w-full max-w-sm rounded-[24px] bg-white p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[16px] bg-[#FAF2DE] text-[#18191C]">
          <BrandMarkIcon />
        </div>
        <h1 className="mt-5 text-[20px] font-bold tracking-[-0.02em] text-[#141518]">{title}</h1>
        <p className="mt-2 text-xs leading-relaxed text-[#6E737D]">{detail}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-5 rounded-full bg-[#18191C] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#2A2C31]"
          >
            Coba lagi
          </button>
        )}
        {wakeUrl && (
          <a
            href={wakeUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-3 block text-[11px] font-semibold text-[#4C6EF5] underline"
          >
            Bangunkan server
          </a>
        )}
      </div>
    </div>
  )
}

function App() {
  const [tab, setTab] = useState('Taksir')
  const [navDirection, setNavDirection] = useState('down')
  const [specs, setSpecs] = useState(DEFAULTS)
  const [result, setResult] = useState(null)
  const [presets, setPresets] = useState([])
  const [cases, setCases] = useState([])
  const [insights, setInsights] = useState(null)
  const [status, setStatus] = useState('loading')
  const [slow, setSlow] = useState(false)
  const [offline, setOffline] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [savedComparables, setSavedComparables] = useState({})
  const readyRef = useRef(false)
  const specsRef = useRef(specs)
  const lastGoodSpecs = useRef(specs)

  useEffect(() => {
    specsRef.current = specs
  }, [specs])

  const specsKey = JSON.stringify(specs)

  const predict = (body, signal) =>
    fetch(`${API}/api/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      signal,
    }).then((res) => (res.ok ? res.json() : Promise.reject(new Error(res.status))))

  // Boot: load reference data and the first prediction together.
  // Free hosting sleeps when idle, so retry for ~80s instead of failing on the first 503.
  useEffect(() => {
    readyRef.current = false
    const controller = new AbortController()
    let cancelled = false
    let timer
    const get = (path) =>
      fetch(`${API}${path}`, { signal: controller.signal }).then((res) =>
        res.ok ? res.json() : Promise.reject(new Error(res.status)),
      )

    const attemptBoot = (tries) =>
      Promise.all([
        get('/api/presets'),
        get('/api/cases'),
        get('/api/insights'),
        predict(JSON.stringify(specsRef.current), controller.signal),
      ])
        .then(([presetData, caseData, insightData, firstResult]) => {
          if (cancelled) return
          setSlow(false)
          setPresets(presetData)
          setCases(caseData)
          setInsights(insightData)
          setResult(firstResult)
          setOffline(false)
          lastGoodSpecs.current = specsRef.current
          readyRef.current = true
          setStatus('ready')
        })
        .catch((error) => {
          if (cancelled || error.name === 'AbortError') return
          if (tries < 16) {
            setSlow(true)
            timer = setTimeout(() => attemptBoot(tries + 1), 5000)
          } else setStatus('error')
        })

    attemptBoot(0)

    return () => {
      cancelled = true
      clearTimeout(timer)
      controller.abort()
    }
  }, [attempt])

  // Re-predict when the specs change
  useEffect(() => {
    if (!readyRef.current) return
    const controller = new AbortController()
    predict(specsKey, controller.signal)
      .then((data) => {
        setResult(data)
        lastGoodSpecs.current = specsRef.current
        setOffline(false)
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setSpecs(lastGoodSpecs.current)
          setOffline(true)
        }
      })
    return () => controller.abort()
  }, [specsKey, attempt])

  const update = (patch) => setSpecs((current) => ({ ...current, ...patch }))
  const activeIndex = Math.max(
    0,
    NAV_ITEMS.findIndex((item) => item.id === tab),
  )

  const navigateTo = (nextTab) => {
    if (nextTab === tab) return
    const nextIndex = NAV_ITEMS.findIndex((item) => item.id === nextTab)
    setNavDirection(nextIndex >= activeIndex ? 'down' : 'up')
    setTab(nextTab)
  }

  const resetAll = () => {
    setSpecs(DEFAULTS)
    navigateTo('Taksir')
  }

  const activeNav = NAV_ITEMS[activeIndex] ?? NAV_ITEMS[0]

  if (status === 'loading') {
    return (
      <StatusScreen
        title={slow ? 'Membangunkan server...' : 'Menghubungkan ke model...'}
        detail={
          slow
            ? 'Server gratis tidur saat tidak dipakai dan butuh ±60 detik untuk bangun.'
            : 'Memuat data dan menjalankan prediksi pertama.'
        }
        wakeUrl={slow && API ? `${API}/api/health` : undefined}
      />
    )
  }

  if (status === 'error' || !result || !insights) {
    return (
      <StatusScreen
        title="API tidak terhubung"
        detail="Server tidak merespons. Jika situs baru dibuka setelah lama, bangunkan servernya dulu lalu coba lagi."
        onRetry={() => {
          setSlow(false)
          setStatus('loading')
          setAttempt((value) => value + 1)
        }}
        wakeUrl={API ? `${API}/api/health` : undefined}
      />
    )
  }

  return (
    <div className="app-frame">
      <aside className="nav-rail" aria-label="Navigasi utama">
        <button
          type="button"
          className="brand-mark"
          onClick={() => navigateTo('Taksir')}
          aria-label="EstiHome"
          title="EstiHome"
        >
          <BrandMarkIcon />
        </button>

        <nav className="rail-menu" style={{ '--active-index': activeIndex }}>
          <span className="rail-indicator" aria-hidden="true" />
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`rail-button ${tab === item.id ? 'is-active' : ''}`}
                aria-label={item.title}
                title={item.title}
              >
                <Icon />
              </button>
            )
          })}
        </nav>

        <div className="rail-footer">
          <button
            type="button"
            className="rail-reset"
            onClick={resetAll}
            aria-label="Reset spesifikasi ke default"
            title="Reset input"
          >
            <ResetIcon />
          </button>
          <div className="rail-meta">
            <span className="tabular">
              {((insights.train_n ?? 1499) + (insights.test_n ?? 375)).toLocaleString('id-ID')}
            </span>
            <small>iklan</small>
          </div>
        </div>
      </aside>

      <section className="app-canvas">
        {offline && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FCEEE9] px-4 py-3 text-xs text-[#141518]">
            <span className="font-medium">API terputus. Menampilkan hasil terakhir.</span>
            <button
              type="button"
              onClick={() => setAttempt((value) => value + 1)}
              className="rounded-full bg-white px-3 py-1.5 font-semibold shadow-[0_1px_3px_rgba(20,21,24,0.08)]"
            >
              Coba lagi
            </button>
          </div>
        )}

        <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h1
            key={tab}
            className={`text-[21px] font-bold leading-tight tracking-[-0.025em] text-[#141518] title-from-${navDirection}`}
          >
            {activeNav.title}
          </h1>

          <div className="flex flex-wrap items-center gap-2">
            {tab === 'Taksir' && (
              <div
                className="inline-flex items-center rounded-full bg-[#F6F7F9] p-0.5"
                role="group"
                aria-label="Pilih wilayah pembanding"
              >
                {REGIONS.map((region) => {
                  const selected = specs.wilayah === region
                  return (
                    <button
                      key={region}
                      type="button"
                      onClick={() => update({ wilayah: region })}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all ${
                        selected
                          ? 'bg-white text-[#141518] shadow-[0_1px_3px_rgba(20,21,24,0.08)]'
                          : 'text-[#6E737D] hover:text-[#141518]'
                      }`}
                    >
                      {region}
                    </button>
                  )
                })}
              </div>
            )}

            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F6F7F9] px-3 py-1.5 text-[11px] font-semibold text-[#141518]">
              <span
                className={`h-2 w-2 rounded-full ${offline ? 'bg-[#D94E4E]' : 'bg-[#22A06B]'}`}
              />
              <span>{offline ? 'Offline' : 'Live'}</span>
            </div>
          </div>
        </header>

        <main className="flex flex-1 flex-col">
          <div
            key={tab}
            className={`page-stage flex flex-1 flex-col page-from-${navDirection}`}
          >
            {tab === 'Taksir' && (
              <TaksirView
                specs={specs}
                update={update}
                presets={presets}
                result={result}
                insights={insights}
                savedComparables={savedComparables}
                onToggleSave={(key) =>
                  setSavedComparables((prev) => ({ ...prev, [key]: !prev[key] }))
                }
              />
            )}
            {tab === 'Tantang Model' && (
              <TantangModelView
                curatedCases={cases}
                testCount={insights.test_n ?? 375}
                onInspectCase={(item) => {
                  const region =
                    item.wilayah ??
                    (item.label?.includes('Jakarta Selatan') ? 'Jakarta Selatan' : 'Tebet')
                  update({
                    lt: Math.max(20, Math.min(1500, Math.round(item.lt))),
                    lb: Math.max(20, Math.min(1200, Math.round(item.lb))),
                    kt: Math.max(1, Math.min(10, Math.round(item.kt))),
                    km: Math.max(1, Math.min(10, Math.round(item.km))),
                    garasi: Boolean(item.garasi),
                    wilayah: region,
                  })
                  navigateTo('Taksir')
                }}
              />
            )}
            {tab === 'Insight' && (
              <InsightView
                insights={insights}
                presets={presets}
                onTryPreset={(preset) => {
                  if (!preset) return
                  update({
                    lt: preset.lt,
                    lb: preset.lb,
                    kt: preset.kt,
                    km: preset.km,
                    garasi: preset.garasi,
                    wilayah: preset.wilayah,
                  })
                  navigateTo('Taksir')
                }}
              />
            )}
          </div>
        </main>
      </section>
    </div>
  )
}

function TaksirView({
  specs,
  update,
  presets,
  result,
  insights,
  savedComparables,
  onToggleSave,
}) {
  const [curveMode, setCurveMode] = useState('Wajar')
  const [visibleRows, setVisibleRows] = useState(4)
  const [darkIntrinsicHeight, setDarkIntrinsicHeight] = useState(440)
  const paramsRef = useRef(null)
  const tableBodyRef = useRef(null)
  const paramsBoxRef = useRef(null)
  const rightColRef = useRef(null)

  // Dynamically size comparable house count to fill remaining space across screen sizes
  useEffect(() => {
    const computeVisibleRows = () => {
      const width = window.innerWidth
      if (width < 640) {
        setVisibleRows(4)
        return
      }
      if (width < 1024) {
        setVisibleRows(6)
        return
      }
      const el = tableBodyRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const firstRowHeight = el.querySelector('tr')?.getBoundingClientRect().height
      const rowHeight = firstRowHeight && firstRowHeight > 30 ? firstRowHeight : 51
      const bottomPadding = 20
      const topInDoc = rect.top + window.scrollY

      // Match whichever is taller: viewport height or the intrinsic height of the right analysis card
      let rightMinBottom = 0
      const rightEl = rightColRef.current
      if (rightEl && darkIntrinsicHeight > 0) {
        const rightRect = rightEl.getBoundingClientRect()
        rightMinBottom = rightRect.top + window.scrollY + darkIntrinsicHeight
      }

      const targetBottom = Math.max(window.innerHeight - bottomPadding, rightMinBottom)
      const available = targetBottom - topInDoc
      const fitted = Math.floor((available + 6) / rowHeight)
      setVisibleRows(Math.max(3, Math.min(16, fitted)))
    }

    const raf = requestAnimationFrame(computeVisibleRows)
    // Re-measure after page entrance animations settle (340ms + 45ms delay)
    const settleTimer = window.setTimeout(computeVisibleRows, 430)
    window.addEventListener('resize', computeVisibleRows)
    document.fonts?.ready?.then(computeVisibleRows)

    let observer
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(computeVisibleRows)
      if (paramsBoxRef.current) observer.observe(paramsBoxRef.current)
    }

    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(settleTimer)
      window.removeEventListener('resize', computeVisibleRows)
      observer?.disconnect()
    }
  }, [darkIntrinsicHeight, result.comparables.length, specs.wilayah])

  const visibleComparables = useMemo(
    () => result.comparables.slice(0, visibleRows),
    [result.comparables, visibleRows],
  )

  const regionStats = useMemo(
    () => insights?.regions?.find((item) => item.name === specs.wilayah) ?? result.region,
    [insights, specs.wilayah, result.region],
  )

  const wfMap = useMemo(() => {
    const map = {}
    for (const row of result.waterfall) {
      map[row.label] = row.value
    }
    return map
  }, [result.waterfall])

  const baseValue = Math.max(Math.abs(wfMap['Harga dasar'] ?? 9e9), 1)
  const ltContrib = wfMap['Luas tanah'] ?? 0
  const lbContrib = wfMap['Luas bangunan'] ?? 0
  const ktContrib = wfMap['Kamar tidur'] ?? 0
  const kmContrib = wfMap['Kamar mandi'] ?? 0

  const activePresetName = presets.find(
    (p) =>
      p.lt === specs.lt &&
      p.lb === specs.lb &&
      p.kt === specs.kt &&
      p.km === specs.km &&
      p.garasi === specs.garasi &&
      p.wilayah === specs.wilayah,
  )?.name

  const featureCards = [
    {
      id: 'lt',
      bg: 'bg-[#EDE8F8]',
      metric: `${specs.lt} m²`,
      label: 'Luas Tanah (LT)',
      rupiahText: signed(ltContrib),
      pct: (ltContrib / baseValue) * 100,
      icon: LandIcon,
    },
    {
      id: 'lb',
      bg: 'bg-[#E5F5EC]',
      metric: `${specs.lb} m²`,
      label: 'Luas Bangunan (LB)',
      rupiahText: signed(lbContrib),
      pct: (lbContrib / baseValue) * 100,
      icon: BuildingIcon,
    },
    {
      id: 'kt',
      bg: 'bg-[#FAF2DE]',
      metric: `${specs.kt} KT`,
      label: 'Kamar Tidur',
      rupiahText: signed(ktContrib),
      pct: (ktContrib / baseValue) * 100,
      icon: RoomIcon,
    },
    {
      id: 'km',
      bg: 'bg-[#FCEEE9]',
      metric: `${specs.km} KM`,
      label: 'Kamar Mandi',
      rupiahText: signed(kmContrib),
      pct: (kmContrib / baseValue) * 100,
      icon: BathIcon,
    },
  ]

  const otherRegion = specs.wilayah === 'Tebet' ? 'Jakarta Selatan' : 'Tebet'

  return (
    <div className="flex flex-1 flex-col gap-4">
      {/* Row 1: Compact Bento Hero (blue chart card + 4 pastel feature cards) */}
      <div className="grid flex-none grid-cols-1 gap-4 lg:grid-cols-[355px_1fr] xl:grid-cols-[405px_1fr]">
        <div className="flex flex-col">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="text-[14px] font-bold tracking-[-0.01em] text-[#141518]">
              Estimasi Harga
            </h2>
            <ReliabilityPill badge={result.badge} />
          </div>

          <HeroEstimateCard
            result={result}
            wilayah={specs.wilayah}
            regionStats={regionStats}
            curveMode={curveMode}
            onChangeMode={setCurveMode}
          />
        </div>

        <div className="flex flex-col">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="text-[14px] font-bold tracking-[-0.01em] text-[#141518]">
              Kontribusi Fitur
            </h2>
            <button
              type="button"
              onClick={() => paramsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
              className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[#141518] transition-colors hover:bg-[#F6F7F9]"
              aria-label="Fokus ke pengaturan parameter"
              title="Atur parameter properti"
            >
              <SlidersIcon className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid flex-1 grid-cols-2 gap-3 lg:grid-cols-4 xl:gap-3.5">
            {featureCards.map((card) => {
              const Icon = card.icon
              const positive = card.pct >= 0
              return (
                <article
                  key={card.id}
                  className={`${card.bg} flex min-h-[164px] flex-col justify-between rounded-[20px] p-4 transition-transform duration-150 hover:-translate-y-0.5`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-1.5">
                      <p className="tabular text-[16px] font-bold leading-snug tracking-[-0.015em] text-[#141518] xl:text-[18px]">
                        {card.metric}
                      </p>
                      <span className="mt-0.5 text-[#9CA3AF]">
                        <DotsIcon className="h-3.5 w-3.5" />
                      </span>
                    </div>
                    <p className="mt-1 truncate text-[12px] font-medium text-[#6E737D]">{card.label}</p>
                    <p className="tabular mt-0.5 text-[11.5px] font-semibold text-[#141518]/75">
                      {card.rupiahText}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-white text-[#141518] shadow-[0_2px_6px_rgba(20,21,24,0.05)]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <span
                      className={`tabular text-[12px] font-bold ${
                        positive ? 'text-[#22A06B]' : 'text-[#D94E4E]'
                      }`}
                    >
                      {signedPct(card.pct)}
                    </span>
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      </div>

      {/* Row 2: Parameters + Comparables Table (7 cols) & Dark Analysis Callout Card (5 cols) */}
      <div className="grid flex-1 grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-7" ref={paramsRef}>
          {/* Preset header + Compact 2x2 parameter strip */}
          <div ref={paramsBoxRef}>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[15px] font-bold tracking-[-0.01em] text-[#141518]">
                Parameter Properti
              </h2>
              <div className="flex flex-wrap items-center gap-1.5">
                {presets.map((preset) => {
                  const active = activePresetName === preset.name
                  return (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() =>
                        update({
                          lt: preset.lt,
                          lb: preset.lb,
                          kt: preset.kt,
                          km: preset.km,
                          garasi: preset.garasi,
                          wilayah: preset.wilayah,
                        })
                      }
                      className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                        active
                          ? 'border-[#18191C] bg-[#18191C] text-white'
                          : 'border-[#ECEEF2] bg-white text-[#6E737D] hover:border-[#18191C]/30 hover:text-[#141518]'
                      }`}
                    >
                      {preset.name}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="rounded-[18px] bg-[#F6F7F9] px-4 py-3.5">
              <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                <RangeControl
                  label="Luas tanah (LT)"
                  value={specs.lt}
                  min={20}
                  max={1500}
                  step={5}
                  unit=" m²"
                  onChange={(lt) => update({ lt })}
                />
                <RangeControl
                  label="Luas bangunan (LB)"
                  value={specs.lb}
                  min={20}
                  max={1200}
                  step={5}
                  unit=" m²"
                  onChange={(lb) => update({ lb })}
                />
                <RangeControl
                  label="Kamar tidur (KT)"
                  value={specs.kt}
                  min={1}
                  max={10}
                  step={1}
                  unit=" KT"
                  onChange={(kt) => update({ kt })}
                />
                <RangeControl
                  label="Kamar mandi (KM)"
                  value={specs.km}
                  min={1}
                  max={10}
                  step={1}
                  unit=" KM"
                  onChange={(km) => update({ km })}
                />
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#ECEEF2] pt-3">
                <p className="text-[11px] text-[#6E737D]">
                  Rentang stabil data latih: <span className="tabular font-semibold text-[#141518]">LT 140–964 m²</span> ·{' '}
                  <span className="tabular font-semibold text-[#141518]">LB 190–951 m²</span>
                </p>

                <button
                  type="button"
                  role="switch"
                  aria-checked={specs.garasi}
                  onClick={() => update({ garasi: !specs.garasi })}
                  className="inline-flex items-center gap-2.5 text-xs font-semibold text-[#141518]"
                >
                  <span>Garasi</span>
                  <span
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                      specs.garasi ? 'bg-[#5B93FF]' : 'bg-[#D1D5DB]'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                        specs.garasi ? 'translate-x-4.5' : 'translate-x-1'
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Market-style Comparable Houses Table */}
          <div className="flex flex-1 flex-col">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-bold tracking-[-0.01em] text-[#141518]">
                Rumah Pembanding Terdekat
              </h2>
              <span className="rounded-full border border-[#ECEEF2] bg-white px-3 py-1 text-[11px] font-medium text-[#6E737D]">
                {specs.wilayah} · {visibleComparables.length} terdekat
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#ECEEF2] text-[11px] font-medium text-[#9CA3AF]">
                    <th className="pb-2 font-medium">Properti</th>
                    <th className="pb-2 font-medium">Harga Aktual</th>
                    <th className="pb-2 font-medium">Selisih</th>
                    <th className="pb-2 font-medium">Kemiripan</th>
                    <th className="pr-1 pb-2 text-right font-medium">Tandai</th>
                  </tr>
                </thead>
                <tbody ref={tableBodyRef} className="divide-y divide-[#ECEEF2]">
                  {visibleComparables.map((row, index) => {
                    const rowKey = `${specs.wilayah}-${index}-${Math.round(row.lt)}-${Math.round(row.lb)}`
                    const saved = Boolean(savedComparables[rowKey])
                    const diffPct =
                      result.price > 0 ? ((row.price - result.price) / result.price) * 100 : 0
                    const similarity = Math.max(
                      52,
                      Math.min(99, Math.round(100 / (1 + (row.distance ?? index * 0.12) * 0.45))),
                    )
                    return (
                      <tr
                        key={rowKey}
                        className="group transition-colors hover:bg-[#F6F7F9]/75"
                      >
                        <td className="py-2 pr-3">
                          <div className="flex items-center gap-3">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#18191C] text-white">
                              <HomeBadgeIcon className="h-4 w-4" />
                            </div>
                            <div>
                              <p className="tabular text-[13px] font-semibold leading-tight tracking-[-0.01em] text-[#141518]">
                                {Math.round(row.lt)}/{Math.round(row.lb)} m² · {Math.round(row.kt)} KT · {Math.round(row.km)} KM
                              </p>
                              <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
                                {row.garasi ? 'Ada garasi' : 'Tanpa garasi'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="tabular py-2 pr-3 text-[13px] font-semibold text-[#141518]">
                          {rupiah(row.price)}
                        </td>
                        <td
                          className={`tabular py-2 pr-3 text-[12px] font-semibold ${
                            Math.abs(diffPct) <= 15 ? 'text-[#22A06B]' : 'text-[#D94E4E]'
                          }`}
                        >
                          {result.price > 0 ? signedPct(diffPct) : '—'}
                        </td>
                        <td className="py-2 pr-3">
                          <span className="tabular inline-flex rounded-full bg-[#E5F5EC] px-2.5 py-0.5 text-[11px] font-semibold text-[#177A50]">
                            {similarity}% mirip
                          </span>
                        </td>
                        <td className="py-2 pr-1 text-right">
                          <button
                            type="button"
                            onClick={() => onToggleSave(rowKey)}
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                              saved
                                ? 'star-pop text-[#5B93FF]'
                                : 'text-[#9CA3AF] hover:bg-white hover:text-[#141518]'
                            }`}
                            aria-label="Tandai rumah pembanding"
                          >
                            <BookmarkIcon filled={saved} className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Dark Obsidian Feature Callout Card (Right 5 cols) */}
        <div className="flex flex-col lg:col-span-5" ref={rightColRef}>
          <DarkAnalysisCard
            result={result}
            wilayah={specs.wilayah}
            regionStats={regionStats}
            otherRegion={otherRegion}
            onCompareRegion={() => update({ wilayah: otherRegion })}
            onIntrinsicHeight={setDarkIntrinsicHeight}
          />
        </div>
      </div>
    </div>
  )
}

function ReliabilityPill({ badge }) {
  const styles = {
    good: 'bg-[#E5F5EC] text-[#177A50]',
    warn: 'bg-[#FAF2DE] text-[#9A6700]',
    bad: 'bg-[#FEE2E2] text-[#B91C1C]',
  }[badge.level]

  return (
    <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${styles}`}>
      {badge.text}
    </span>
  )
}

function HeroEstimateCard({ result, wilayah, regionStats, curveMode, onChangeMode }) {
  const [hoverIdx, setHoverIdx] = useState(null)
  const { price, raw_price, range } = result
  const hasRange = raw_price > 0
  const medianValue = regionStats?.median ?? 4.5e9
  const r2 = regionStats?.r2 ?? 0.597

  // Build a 48-point quantile price curve synchronized with MLR range, R², and regional median
  const chart = useMemo(() => {
    const count = 48
    const width = 360
    const height = 108
    const topPad = 34
    const bottomPad = 18
    const plotH = height - topPad - bottomPad

    const idxP10 = 6
    const idxP25 = 15
    const idxMid = 24
    const idxP75 = 33
    const idxP90 = 38

    // Dispersion noise scales inversely with regional R² (Tebet tighter, Jaksel more volatile)
    const volatility = Math.max(0.015, (1 - r2) * 0.085)
    const seed = Math.round(price / 1e7) + (wilayah === 'Tebet' ? 17 : 53)

    const p10 = hasRange ? range.p10 : 0
    const p25 = hasRange ? range.p25 : 0
    const p50 = hasRange ? price : 0
    const p75 = hasRange ? range.p75 : 0
    const p90 = hasRange ? range.p90 : 0

    const anchors = [
      { idx: 0, val: p10 * 0.88 },
      { idx: idxP10, val: p10 },
      { idx: idxP25, val: p25 },
      { idx: idxMid, val: p50 },
      { idx: idxP75, val: p75 },
      { idx: idxP90, val: p90 },
      { idx: count - 1, val: p90 * 1.09 },
    ]

    const interp = (i) => {
      for (let a = 0; a < anchors.length - 1; a += 1) {
        const left = anchors[a]
        const right = anchors[a + 1]
        if (i >= left.idx && i <= right.idx) {
          const span = right.idx - left.idx || 1
          const t = (i - left.idx) / span
          return left.val + (right.val - left.val) * t
        }
      }
      return p50
    }

    const rawSeries = Array.from({ length: count }, (_, i) => {
      const base = interp(i)
      const isAnchor = i === idxP10 || i === idxP25 || i === idxMid || i === idxP75 || i === idxP90
      if (!hasRange) {
        return { idx: i, percentile: Math.round(5 + (i / (count - 1)) * 90), val: 0 }
      }
      // Subtle multi-harmonic micro-texture so line feels organic like empirical market quantiles
      const wave =
        Math.sin(i * 1.35 + seed * 0.13) * 0.55 +
        Math.cos(i * 2.7 + seed * 0.07) * 0.3 +
        Math.sin(i * 4.4) * 0.15
      const val = isAnchor ? base : Math.max(0, base * (1 + wave * volatility))
      return {
        idx: i,
        percentile: Math.round(5 + (i / (count - 1)) * 90),
        val,
      }
    })

    const values = rawSeries.map((pt) => pt.val)
    const minV = Math.min(...values, hasRange ? medianValue * 0.85 : 0)
    const maxV = Math.max(...values, hasRange ? medianValue * 1.05 : 1e9)
    const spanV = maxV - minV || 1

    const points = rawSeries.map((pt) => {
      const x = (pt.idx / (count - 1)) * width
      const norm = hasRange ? (pt.val - minV) / spanV : 0.14
      const y = topPad + (1 - norm) * plotH
      return {
        ...pt,
        x,
        y,
        xPct: (x / width) * 100,
        yPct: (y / height) * 100,
      }
    })

    // Find closest point on curve matching regional median so Median tab tracks dynamically
    let idxMedian = idxMid
    let bestDiff = Infinity
    for (const pt of points) {
      const diff = Math.abs(pt.val - medianValue)
      if (diff < bestDiff) {
        bestDiff = diff
        idxMedian = pt.idx
      }
    }

    const linePath = points
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ')
    const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`

    const slicePaths = (startIdx, endIdx) => {
      const sub = points.slice(startIdx, endIdx + 1)
      const line = sub
        .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
        .join(' ')
      const area = `${line} L ${sub[sub.length - 1].x.toFixed(1)} ${height} L ${sub[0].x.toFixed(1)} ${height} Z`
      return { line, area }
    }

    return {
      width,
      height,
      points,
      linePath,
      areaPath,
      bandP10P90: slicePaths(idxP10, idxP90),
      bandP25P75: slicePaths(idxP25, idxP75),
      idxP10,
      idxP25,
      idxMid,
      idxP75,
      idxP90,
      idxMedian,
    }
  }, [hasRange, medianValue, price, r2, range.p10, range.p25, range.p75, range.p90, wilayah])

  const modeOptions = [
    {
      id: 'Rentang Luas',
      hint: 'Rentang luas 80% historis (P10–P90)',
      callout: hasRange ? `Rp ${bil(toB(range.p10))}–${bil(toB(range.p90))} M` : 'Di bawah Rp 0',
      point: chart.points[chart.idxP90],
      band: chart.bandP10P90,
    },
    {
      id: 'Wajar',
      hint: 'Rentang wajar 50% historis (P25–P75)',
      callout: hasRange ? `Rp ${bil(toB(range.p25))}–${bil(toB(range.p75))} M` : 'Di bawah Rp 0',
      point: chart.points[chart.idxP75],
      band: chart.bandP25P75,
    },
    {
      id: 'Estimasi',
      hint: 'Titik estimasi utama model MLR',
      callout: rupiah(price),
      point: chart.points[chart.idxMid],
      band: null,
    },
    {
      id: 'Median',
      hint: `Harga tengah pasar di ${wilayah}`,
      callout: `Median ${rupiah(medianValue)}`,
      point: chart.points[chart.idxMedian],
      band: null,
    },
  ]

  const activeMode = modeOptions.find((m) => m.id === curveMode) ?? modeOptions[1]
  const hoveredPoint = hoverIdx !== null ? chart.points[hoverIdx] : null
  const focusPoint = hoveredPoint ?? activeMode.point
  const hoverTier = hoveredPoint
    ? hoveredPoint.percentile < 25
      ? 'Bawah'
      : hoveredPoint.percentile <= 75
        ? 'Wajar'
        : 'Atas'
    : ''
  const calloutText = hoveredPoint
    ? `${hoverTier} · ${rupiah(hoveredPoint.val)}`
    : activeMode.callout

  // Interpolate anchor and transform from 0..1 so pill never clips past card edges at any text width
  const t = Math.max(0, Math.min(1, focusPoint.xPct / 100))
  const handleChartMove = (event) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
    setHoverIdx(Math.round(ratio * (chart.points.length - 1)))
  }

  return (
    <section className="relative flex min-h-[172px] flex-1 flex-col justify-between overflow-hidden rounded-[20px] bg-[#EBF3FE] pt-4 pb-3">
      <div className="relative z-10 flex items-start justify-between gap-3 px-5">
        <div>
          <p className="tabular text-[24px] font-bold leading-tight tracking-[-0.025em] text-[#141518] xl:text-[26px]">
            Rp {bil(toB(price))} <span className="text-[14px] font-semibold text-[#6E737D]">Miliar</span>
          </p>
          <p className="mt-0.5 text-[11.5px] font-medium text-[#6E737D]">
            Estimasi harga wajar · {wilayah}
          </p>
        </div>

        <span className="mt-0.5 text-[#9CA3AF]">
          <DotsIcon className="h-3.5 w-3.5" />
        </span>
      </div>

      {/* Edge-to-edge interactive quantile curve mirroring reference */}
      <div
        className="relative -mb-2 mt-1 min-h-[82px] w-full flex-1 cursor-crosshair select-none"
        onMouseMove={handleChartMove}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <svg
          viewBox={`0 0 ${chart.width} ${chart.height}`}
          preserveAspectRatio="none"
          className="h-full w-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="estihomeBaseFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6CA4F8" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#6CA4F8" stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id="estihomeBandFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#5B93FF" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#5B93FF" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          <path d={chart.areaPath} fill="url(#estihomeBaseFill)" />
          {activeMode.band && hoverIdx === null && (
            <path d={activeMode.band.area} fill="url(#estihomeBandFill)" />
          )}
          <path
            d={chart.linePath}
            fill="none"
            stroke="#8CB9FA"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {activeMode.band && hoverIdx === null && (
            <path
              d={activeMode.band.line}
              fill="none"
              stroke="#5B93FF"
              strokeWidth="1.8"
              vectorEffect="non-scaling-stroke"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}
        </svg>

        {/* Vertical dashed guide line synced to exact point X */}
        <div
          className="pointer-events-none absolute top-[24px] bottom-0 w-px border-l border-dashed border-[#7EB0F7]/75 transition-[left] duration-150"
          style={{ left: `${focusPoint.xPct}%` }}
        />

        {/* Crisp non-distorting glowing blue dot synced to exact (x, y) on curve */}
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-150"
          style={{ left: `${focusPoint.xPct}%`, top: `${focusPoint.yPct}%` }}
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#5B93FF]/20">
            <span className="h-2.5 w-2.5 rounded-full border-[1.5px] border-[#EBF3FE] bg-[#5B93FF] shadow-[0_1px_4px_rgba(91,147,255,0.45)]" />
          </span>
        </div>

        {/* Floating dark obsidian pill tooltip mathematically clamped inside 12px horizontal margins */}
        <div
          className="pointer-events-none absolute top-0 z-10 transition-[left,transform] duration-150"
          style={{
            left: `calc(12px + (100% - 24px) * ${t})`,
            transform: `translateX(-${t * 100}%)`,
          }}
        >
          <div className="tabular whitespace-nowrap rounded-full bg-[#18191C] px-3 py-1 text-[10.5px] font-bold tracking-[-0.01em] text-white shadow-[0_8px_18px_rgba(20,21,24,0.2)]">
            {calloutText}
          </div>
        </div>
        {/* Pointer triangle anchored directly above the vertical guide line */}
        <span
          className="pointer-events-none absolute top-[19px] z-10 h-2 w-2 -translate-x-1/2 rotate-45 bg-[#18191C] transition-[left] duration-150"
          style={{ left: `clamp(24px, ${focusPoint.xPct}%, calc(100% - 24px))` }}
        />
      </div>

      <div className="relative z-10 flex items-center justify-between gap-2 px-5 pt-1">
        <div className="flex items-center gap-3">
          {modeOptions.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => onChangeMode(option.id)}
              title={option.hint}
              className={`text-[11px] transition-colors ${
                curveMode === option.id
                  ? 'font-bold text-[#141518]'
                  : 'font-medium text-[#8B95A5] hover:text-[#141518]'
              }`}
            >
              {option.id}
            </button>
          ))}
        </div>
        <span className="tabular text-[10.5px] font-medium text-[#6E737D]">
          R² {r2.toFixed(3).replace('.', ',')}
        </span>
      </div>
    </section>
  )
}

function RangeControl({ label, value, min, max, step = 5, unit, onChange }) {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100))
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-medium text-[#6E737D]">{label}</span>
        <span className="tabular text-[12px] font-bold text-[#141518]">
          {value}
          {unit}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="bento-range mt-1.5"
        style={{
          background: `linear-gradient(to right, #5B93FF 0%, #5B93FF ${pct}%, #E2E8F0 ${pct}%, #E2E8F0 100%)`,
        }}
      />
    </label>
  )
}

function DarkAnalysisCard({
  result,
  wilayah,
  regionStats,
  otherRegion,
  onCompareRegion,
  onIntrinsicHeight,
}) {
  const titleRef = useRef(null)
  const summaryRef = useRef(null)
  const waterfallRef = useRef(null)
  const ctaRef = useRef(null)
  const maxAbs = Math.max(...result.waterfall.map((row) => Math.abs(row.value)), 1)

  let summaryText
  if (result.raw_price <= 0) {
    summaryText =
      'Prediksi mentah negatif di ekor bawah data latih; estimasi otomatis dibatasi ke Rp 0.'
  } else if (result.badge.level === 'warn' && result.badge.text.includes('jangkauan')) {
    summaryText =
      'Spesifikasi di luar kepadatan data latih; gunakan Rentang Luas harga sebagai acuan utama.'
  } else if (wilayah === 'Tebet') {
    summaryText = `Akurasi wilayah Tebet relatif stabil (R² ${(regionStats?.r2 ?? 0.844)
      .toFixed(3)
      .replace('.', ',')}, MAE ${rupiah(regionStats?.mae ?? 1.73e9)}) untuk properti tipikal.`
  } else {
    summaryText = `Pasar Jakarta Selatan lebih heterogen (R² ${(regionStats?.r2 ?? 0.491)
      .toFixed(3)
      .replace('.', ',')}, MAE ${rupiah(regionStats?.mae ?? 6.83e9)}) karena variasi mikro-lokasi.`
  }

  // Report intrinsic (unstretched) card height so left comparables table fills at least this height
  useEffect(() => {
    if (!onIntrinsicHeight) return
    const measure = () => {
      const wf = waterfallRef.current
      if (!wf) return
      const children = Array.from(wf.children)
      const wfRowsH = children.reduce((sum, child) => sum + child.getBoundingClientRect().height, 0)
      const wfGaps = Math.max(0, children.length - 1) * 6
      const wfPadding = 28 // p-3.5
      const cardPadding = 40 // p-5
      const topGap = 8 + 14 + 16 // mt-2 + mt-3.5 + mt-4
      const total =
        cardPadding +
        (titleRef.current?.getBoundingClientRect().height ?? 28) +
        (summaryRef.current?.getBoundingClientRect().height ?? 38) +
        wfPadding +
        wfRowsH +
        wfGaps +
        (ctaRef.current?.getBoundingClientRect().height ?? 36) +
        topGap
      onIntrinsicHeight(Math.ceil(total))
    }
    const raf = requestAnimationFrame(measure)
    window.addEventListener('resize', measure)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', measure)
    }
  }, [onIntrinsicHeight, summaryText, result.waterfall.length])

  return (
    <section className="relative flex flex-1 flex-col justify-between overflow-hidden rounded-[22px] bg-[#18191C] p-5 text-white">
      {/* Decorative subtle geometric outlines matching reference dark card */}
      <svg
        viewBox="0 0 220 180"
        className="pointer-events-none absolute -right-6 -bottom-6 h-44 w-52 opacity-[0.16]"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="44"
          y="30"
          width="150"
          height="96"
          rx="16"
          transform="rotate(-12 44 30)"
          stroke="white"
          strokeWidth="1.2"
        />
        <rect
          x="68"
          y="58"
          width="150"
          height="96"
          rx="16"
          transform="rotate(-4 68 58)"
          stroke="white"
          strokeWidth="1.2"
        />
      </svg>

      <div className="relative z-10 flex flex-1 flex-col">
        <h3 ref={titleRef} className="text-[19px] font-bold leading-snug tracking-[-0.02em] text-white">
          Analisis{' '}
          <span className="mx-0.5 inline-block -rotate-2 rounded-lg border border-white/30 bg-white/10 px-2.5 py-0.5 text-[14px] font-bold text-white">
            MLR
          </span>{' '}
          &amp; Kontribusi
        </h3>
        <p ref={summaryRef} className="mt-2 min-h-[38px] text-[12px] leading-[1.55] text-white/65">
          {summaryText}
        </p>

        {/* Clean Waterfall Breakdown */}
        <div
          ref={waterfallRef}
          className="mt-3.5 flex flex-1 flex-col justify-between gap-1.5 rounded-[16px] bg-white/[0.05] p-3.5"
        >
          <div className="flex items-center justify-between text-[11px] font-medium text-white/45">
            <span>Komponen Waterfall</span>
            <span>Dampak (Rp)</span>
          </div>
          {result.waterfall.map((row) => {
            const widthPct = Math.max(4, Math.min(100, (Math.abs(row.value) / maxAbs) * 100))
            const barColor = {
              base: 'bg-white/40',
              pos: 'bg-[#22A06B]',
              neg: 'bg-[#D94E4E]',
              total: 'bg-[#5B93FF]',
            }[row.kind]
            const textColor = {
              base: 'text-white/80',
              pos: 'text-[#4ADE80]',
              neg: 'text-[#F87171]',
              total: 'text-[#BFD8FF] font-bold',
            }[row.kind]

            return (
              <div key={row.label} className="grid grid-cols-[96px_1fr_82px] items-center gap-2.5">
                <span
                  className={`truncate text-[11.5px] ${
                    row.kind === 'total' ? 'font-semibold text-white' : 'text-white/70'
                  }`}
                >
                  {row.label}
                </span>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`bar-smooth h-full rounded-full ${barColor}`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
                <span className={`tabular text-right text-[11.5px] font-medium ${textColor}`}>
                  {row.kind === 'pos' || row.kind === 'neg'
                    ? signed(row.value)
                    : rupiah(Math.max(0, row.value))}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      <div ref={ctaRef} className="relative z-10 mt-4 flex items-center">
        <button
          type="button"
          onClick={onCompareRegion}
          className="min-w-[200px] rounded-full bg-[#BFD8FF] px-5 py-2.5 text-center text-xs font-bold text-[#141518] transition-colors hover:bg-[#D6E6FF]"
        >
          Bandingkan {otherRegion}
        </button>
      </div>
    </section>
  )
}

function parseBillionInput(raw) {
  if (typeof raw !== 'string') return null
  const cleaned = raw.trim().replace(',', '.')
  if (!cleaned) return null
  const num = Number(cleaned)
  if (!Number.isFinite(num) || num < 0) return null
  return num * 1e9
}

function TantangModelView({ curatedCases, testCount, onInspectCase }) {
  const [mode, setMode] = useState('curated')
  const [regionFilter, setRegionFilter] = useState('Semua')
  const [randomCases, setRandomCases] = useState([])
  const [loadingRandom, setLoadingRandom] = useState(false)
  const [randomError, setRandomError] = useState(false)
  const [roundId, setRoundId] = useState(0)
  const [revealed, setRevealed] = useState({})
  const [guesses, setGuesses] = useState({})
  const randomAbortRef = useRef(null)

  const pastelBgs = ['bg-[#EBF3FE]', 'bg-[#EDE8F8]', 'bg-[#E5F5EC]', 'bg-[#FAF2DE]']
  const regionOptions = ['Semua', 'Tebet', 'Jakarta Selatan']

  useEffect(() => {
    return () => randomAbortRef.current?.abort()
  }, [])

  const fetchRandomRound = (targetRegion = regionFilter) => {
    randomAbortRef.current?.abort()
    const controller = new AbortController()
    randomAbortRef.current = controller

    setLoadingRandom(true)
    setRandomError(false)
    setRevealed({})
    setGuesses({})
    const query = new URLSearchParams({ mode: 'random', n: '4' })
    if (targetRegion !== 'Semua') query.set('wilayah', targetRegion)

    fetch(`${API}/api/cases?${query.toString()}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(res.status))))
      .then((data) => {
        setRandomCases(data)
        setRoundId((n) => n + 1)
        setLoadingRandom(false)
      })
      .catch((error) => {
        if (error.name === 'AbortError') return
        setRandomError(true)
        setLoadingRandom(false)
      })
  }

  const handleModeChange = (nextMode) => {
    if (nextMode === mode) return
    setMode(nextMode)
    setRevealed({})
    setGuesses({})
    if (nextMode === 'random') {
      fetchRandomRound(regionFilter)
    } else {
      randomAbortRef.current?.abort()
      setRandomError(false)
      setLoadingRandom(false)
      setRoundId((n) => n + 1)
    }
  }

  const handleRegionChange = (nextRegion) => {
    if (nextRegion === regionFilter) return
    setRegionFilter(nextRegion)
    setRevealed({})
    setGuesses({})
    if (mode === 'random') {
      fetchRandomRound(nextRegion)
    } else {
      setRoundId((n) => n + 1)
    }
  }

  const activeCases = useMemo(() => {
    if (mode === 'random') return randomCases
    if (regionFilter === 'Semua') return curatedCases
    return curatedCases.filter((item) => {
      const region =
        item.wilayah ?? (item.label?.includes('Jakarta Selatan') ? 'Jakarta Selatan' : 'Tebet')
      return region === regionFilter
    })
  }, [curatedCases, mode, randomCases, regionFilter])

  const openedCount = activeCases.filter((_, idx) => Boolean(revealed[idx])).length

  // Live round scoreboard comparing user guesses vs MLR predictions on revealed cards
  const roundStats = useMemo(() => {
    let userWins = 0
    let modelWins = 0
    let ties = 0
    let userErrSum = 0
    let modelErrSum = 0
    let guessedCount = 0

    activeCases.forEach((item, idx) => {
      if (!revealed[idx]) return
      const guessRp = parseBillionInput(guesses[idx] ?? '')
      const predClipped = Math.max(0, item.predicted)
      const modelErr = Math.abs(predClipped - item.actual) / Math.max(item.actual, 1)
      if (guessRp !== null) {
        const userErr = Math.abs(guessRp - item.actual) / Math.max(item.actual, 1)
        guessedCount += 1
        userErrSum += userErr
        modelErrSum += modelErr
        if (Math.abs(userErr - modelErr) < 0.005) ties += 1
        else if (userErr < modelErr) userWins += 1
        else modelWins += 1
      }
    })

    return {
      userWins,
      modelWins,
      ties,
      guessedCount,
      avgUserErr: guessedCount > 0 ? (userErrSum / guessedCount) * 100 : null,
      avgModelErr: guessedCount > 0 ? (modelErrSum / guessedCount) * 100 : null,
    }
  }, [activeCases, guesses, revealed])

  const nudgeGuess = (index, delta) => {
    setGuesses((prev) => {
      const current = parseBillionInput(prev[index] ?? '')
      const base = current !== null ? current / 1e9 : 5
      const next = Math.max(0.5, Math.round((base + delta) * 10) / 10)
      return { ...prev, [index]: next.toFixed(1).replace('.', ',') }
    })
  }

  const revealAll = () => {
    const next = {}
    activeCases.forEach((_, idx) => {
      next[idx] = true
    })
    setRevealed(next)
  }

  const resetRound = () => {
    setRevealed({})
    setGuesses({})
  }

  const renderCaseCard = (item, index) => {
    const open = Boolean(revealed[index])
    const predictedClipped = Math.max(0, item.predicted)
    const modelErrPct = (Math.abs(predictedClipped - item.actual) / Math.max(item.actual, 1)) * 100
    const isAccurate = item.predicted > 0 && modelErrPct <= 15
    const guessRp = parseBillionInput(guesses[index] ?? '')
    const userErrPct =
      guessRp !== null ? (Math.abs(guessRp - item.actual) / Math.max(item.actual, 1)) * 100 : null

    let winner = null
    if (open && userErrPct !== null) {
      if (Math.abs(userErrPct - modelErrPct) < 0.5) winner = 'tie'
      else winner = userErrPct < modelErrPct ? 'user' : 'model'
    }

    const maxBarValue = Math.max(item.actual, predictedClipped, guessRp ?? 0, 1e9)

    return (
      <article
        key={`${mode}-${regionFilter}-${item.label}-${index}`}
        className={`${pastelBgs[index % pastelBgs.length]} rounded-[22px] p-5 transition-shadow duration-200 hover:shadow-[0_8px_22px_rgba(20,21,24,0.06)]`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex rounded-full bg-white/85 px-3 py-1 text-[11px] font-semibold text-[#141518]">
                {item.label}
              </span>
              {winner === 'user' && (
                <span className="value-pop inline-flex rounded-full bg-[#E5F5EC] px-2.5 py-1 text-[10.5px] font-bold text-[#177A50]">
                  Tebakanmu lebih dekat
                </span>
              )}
              {winner === 'model' && (
                <span className="value-pop inline-flex rounded-full bg-[#18191C] px-2.5 py-1 text-[10.5px] font-bold text-white">
                  Model MLR unggul
                </span>
              )}
              {winner === 'tie' && (
                <span className="value-pop inline-flex rounded-full bg-white/85 px-2.5 py-1 text-[10.5px] font-bold text-[#141518]">
                  Seri
                </span>
              )}
            </div>

            <h3 className="tabular mt-3 text-[19px] font-bold tracking-[-0.015em] text-[#141518]">
              {item.lt}/{item.lb} m² · {item.kt} KT · {item.km} KM
            </h3>
            <p className="mt-0.5 text-xs font-medium text-[#6E737D]">
              Luas tanah {item.lt} m² · Bangunan {item.lb} m² ·{' '}
              {item.garasi ? 'Ada garasi' : 'Tanpa garasi'}
            </p>
          </div>

          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-white text-[#141518] shadow-[0_2px_8px_rgba(20,21,24,0.05)]">
            <HomeBadgeIcon className="h-4 w-4" />
          </div>
        </div>

        {/* Smoothly collapsible closed guess panel */}
        <div className={`collapse-grid ${!open ? 'is-open mt-4' : 'mt-0'}`} aria-hidden={open}>
          <div className="collapse-inner space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/75 px-3.5 py-2.5">
              <span className="text-[11.5px] font-medium text-[#6E737D]">
                Tebakan kamu <span className="text-[#9CA3AF]">(opsional)</span>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  tabIndex={open ? -1 : 0}
                  onClick={() => nudgeGuess(index, -0.5)}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F6F7F9] text-xs font-bold text-[#141518] transition-colors hover:bg-[#ECEEF2]"
                  aria-label="Kurangi tebakan 0,5 miliar"
                >
                  −
                </button>
                <div className="flex items-center rounded-full border border-[#ECEEF2] bg-white px-2.5 py-1">
                  <span className="text-[11px] font-semibold text-[#6E737D]">Rp</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="mis. 5,0"
                    tabIndex={open ? -1 : 0}
                    value={guesses[index] ?? ''}
                    onChange={(event) =>
                      setGuesses((prev) => ({ ...prev, [index]: event.target.value }))
                    }
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        setRevealed((prev) => ({ ...prev, [index]: true }))
                      }
                    }}
                    className="tabular w-14 bg-transparent px-1 text-center text-xs font-bold text-[#141518] outline-none placeholder:font-normal placeholder:text-[#9CA3AF]"
                    aria-label={`Tebakan harga untuk ${item.label} dalam miliar rupiah`}
                  />
                  <span className="text-[11px] font-semibold text-[#6E737D]">M</span>
                </div>
                <button
                  type="button"
                  tabIndex={open ? -1 : 0}
                  onClick={() => nudgeGuess(index, 0.5)}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F6F7F9] text-xs font-bold text-[#141518] transition-colors hover:bg-[#ECEEF2]"
                  aria-label="Tambah tebakan 0,5 miliar"
                >
                  +
                </button>
              </div>
            </div>

            <button
              type="button"
              tabIndex={open ? -1 : 0}
              onClick={() => setRevealed((prev) => ({ ...prev, [index]: true }))}
              className="w-full rounded-full bg-[#18191C] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#2A2C31]"
            >
              {guessRp !== null ? 'Kunci Tebakan & Buka Hasil' : 'Buka Harga Aktual & Prediksi'}
            </button>
          </div>
        </div>

        {/* Smoothly expanding revealed result panel */}
        <div className={`collapse-grid ${open ? 'is-open mt-4' : 'mt-0'}`} aria-hidden={!open}>
          <div className="collapse-inner space-y-3">
            <div className={`grid gap-2.5 ${guessRp !== null ? 'grid-cols-3' : 'grid-cols-2'}`}>
              <div className="rounded-2xl bg-white/90 p-3">
                <p className="text-[10.5px] font-medium text-[#6E737D]">Harga Aktual</p>
                <p className="tabular mt-1 text-[16px] font-bold text-[#141518]">
                  {rupiah(item.actual)}
                </p>
              </div>
              <div className="rounded-2xl bg-white/90 p-3">
                <p className="text-[10.5px] font-medium text-[#6E737D]">Prediksi MLR</p>
                <p className="tabular mt-1 text-[16px] font-bold text-[#141518]">
                  {rupiah(predictedClipped)}
                </p>
                <p
                  className={`tabular mt-0.5 text-[10.5px] font-semibold ${
                    isAccurate ? 'text-[#22A06B]' : 'text-[#D94E4E]'
                  }`}
                >
                  {item.predicted < 0 ? 'Mentah negatif' : `Selisih ${modelErrPct.toFixed(0)}%`}
                </p>
              </div>
              {guessRp !== null && (
                <div className="rounded-2xl bg-white/90 p-3">
                  <p className="text-[10.5px] font-medium text-[#6E737D]">Tebakan Kamu</p>
                  <p className="tabular mt-1 text-[16px] font-bold text-[#141518]">
                    {rupiah(guessRp)}
                  </p>
                  <p
                    className={`tabular mt-0.5 text-[10.5px] font-semibold ${
                      userErrPct <= 15 ? 'text-[#22A06B]' : 'text-[#D94E4E]'
                    }`}
                  >
                    Selisih {userErrPct.toFixed(0)}%
                  </p>
                </div>
              )}
            </div>

            {/* Compact visual comparison bars */}
            <div className="space-y-1.5 rounded-2xl bg-white/75 px-3.5 py-2.5">
              <div className="grid grid-cols-[64px_1fr] items-center gap-2 text-[10.5px]">
                <span className="font-medium text-[#6E737D]">Aktual</span>
                <div className="h-1.5 overflow-hidden rounded-full bg-black/5">
                  <div
                    className="bar-smooth h-full rounded-full bg-[#18191C]"
                    style={{ width: open ? `${Math.max(4, (item.actual / maxBarValue) * 100)}%` : '0%' }}
                  />
                </div>
              </div>
              <div className="grid grid-cols-[64px_1fr] items-center gap-2 text-[10.5px]">
                <span className="font-medium text-[#6E737D]">MLR</span>
                <div className="h-1.5 overflow-hidden rounded-full bg-black/5">
                  <div
                    className={`bar-smooth h-full rounded-full ${isAccurate ? 'bg-[#22A06B]' : 'bg-[#5B93FF]'}`}
                    style={{ width: open ? `${Math.max(3, (predictedClipped / maxBarValue) * 100)}%` : '0%' }}
                  />
                </div>
              </div>
              {guessRp !== null && (
                <div className="grid grid-cols-[64px_1fr] items-center gap-2 text-[10.5px]">
                  <span className="font-medium text-[#6E737D]">Kamu</span>
                  <div className="h-1.5 overflow-hidden rounded-full bg-black/5">
                    <div
                      className="bar-smooth h-full rounded-full bg-[#22A06B]"
                      style={{ width: open ? `${Math.max(3, (guessRp / maxBarValue) * 100)}%` : '0%' }}
                    />
                  </div>
                </div>
              )}
            </div>

            <p className="text-xs leading-relaxed text-[#141518]/80">{item.lesson}</p>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                tabIndex={open ? 0 : -1}
                onClick={() => onInspectCase(item)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#18191C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2A2C31]"
              >
                <span>Analisis di Kalkulator</span>
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                tabIndex={open ? 0 : -1}
                onClick={() => setRevealed((prev) => ({ ...prev, [index]: false }))}
                className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#141518] transition-colors hover:bg-white/80"
              >
                Tutup Kartu
              </button>
            </div>
          </div>
        </div>
      </article>
    )
  }

  return (
    <div className="flex flex-1 flex-col justify-between gap-5">
      <div className="space-y-4">
        {/* Top Control & Mode Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] bg-[#F6F7F9] px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-full bg-white p-0.5 shadow-[0_1px_2px_rgba(20,21,24,0.05)]">
              <button
                type="button"
                onClick={() => handleModeChange('curated')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  mode === 'curated'
                    ? 'bg-[#18191C] text-white'
                    : 'text-[#6E737D] hover:text-[#141518]'
                }`}
              >
                4 Kasus Pilihan
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('random')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  mode === 'random'
                    ? 'bg-[#18191C] text-white'
                    : 'text-[#6E737D] hover:text-[#141518]'
                }`}
              >
                Acak dari {testCount} Data Uji
              </button>
            </div>

            <div className="inline-flex rounded-full bg-white/80 p-0.5">
              {regionOptions.map((region) => (
                <button
                  key={region}
                  type="button"
                  onClick={() => handleRegionChange(region)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all ${
                    regionFilter === region
                      ? 'bg-white text-[#141518] shadow-[0_1px_3px_rgba(20,21,24,0.08)]'
                      : 'text-[#6E737D] hover:text-[#141518]'
                  }`}
                >
                  {region}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {mode === 'random' && (
              <button
                type="button"
                onClick={() => fetchRandomRound(regionFilter)}
                disabled={loadingRandom}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#18191C] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#2A2C31] disabled:opacity-60"
              >
                <ShuffleIcon className="h-3.5 w-3.5" />
                <span>{loadingRandom ? 'Mengacak…' : 'Acak Ulang'}</span>
              </button>
            )}
            <span className="tabular rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#141518]">
              {openedCount}/{activeCases.length} Terbuka
            </span>
            {openedCount < activeCases.length ? (
              <button
                type="button"
                onClick={revealAll}
                className="rounded-full border border-[#ECEEF2] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#141518] transition-colors hover:border-[#18191C]"
              >
                Buka Semua
              </button>
            ) : (
              <button
                type="button"
                onClick={resetRound}
                className="rounded-full border border-[#ECEEF2] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#141518] transition-colors hover:border-[#18191C]"
              >
                Reset Ronde
              </button>
            )}
          </div>
        </div>

        {mode === 'random' && randomError && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FCEEE9] px-4 py-3 text-xs text-[#141518]">
            <span className="font-medium">Gagal mengambil sampel acak dari API. Pastikan backend aktif.</span>
            <button
              type="button"
              onClick={() => fetchRandomRound(regionFilter)}
              className="rounded-full bg-white px-3 py-1.5 font-semibold shadow-[0_1px_3px_rgba(20,21,24,0.08)]"
            >
              Coba lagi
            </button>
          </div>
        )}

        {/* Sequential order on mobile */}
        <div key={`m-${roundId}`} className="reveal-enter flex flex-col gap-4 md:hidden">
          {activeCases.map((item, index) => renderCaseCard(item, index))}
        </div>

        {/* Two independent columns on desktop so expanding one card never shifts adjacent cards */}
        <div key={`d-${roundId}`} className="reveal-enter hidden items-start gap-4 md:grid md:grid-cols-2">
          <div className="flex flex-col gap-4">
            {activeCases.map((item, index) => (index % 2 === 0 ? renderCaseCard(item, index) : null))}
          </div>
          <div className="flex flex-col gap-4">
            {activeCases.map((item, index) => (index % 2 === 1 ? renderCaseCard(item, index) : null))}
          </div>
        </div>
      </div>

      {/* Dark Obsidian Session Summary Strip */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] bg-[#18191C] px-6 py-4 text-white transition-all duration-300">
        <div
          key={`${openedCount}-${roundStats.guessedCount}-${roundStats.userWins}-${roundStats.modelWins}`}
          className="value-pop"
        >
          <p className="text-[13px] font-bold">
            {roundStats.guessedCount > 0
              ? `Skor Ronde: Kamu ${roundStats.userWins} – ${roundStats.modelWins} Model MLR${
                  roundStats.ties > 0 ? ` (${roundStats.ties} seri)` : ''
                }`
              : 'Mode Tantang Model · Data Uji Nyata'}
          </p>
          <p className="mt-0.5 text-xs text-white/60">
            {roundStats.guessedCount > 0
              ? `Rata-rata error dari ${roundStats.guessedCount} tebakanmu: ${roundStats.avgUserErr.toFixed(0)}% vs Model MLR ${roundStats.avgModelErr.toFixed(0)}%.`
              : `Masukkan tebakan harga pada kartu (opsional) lalu buka hasil untuk membandingkan instingmu melawan prediksi model dari ${testCount} data uji.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {openedCount > 0 && (
            <button
              type="button"
              onClick={resetRound}
              className="value-pop rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/10"
            >
              Ulangi Ronde
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMode('random')
              fetchRandomRound(regionFilter)
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#BFD8FF] px-4 py-2 text-xs font-bold text-[#141518] transition-colors hover:bg-[#D6E6FF]"
          >
            <ShuffleIcon className="h-3.5 w-3.5" />
            <span>Coba 4 Rumah Acak</span>
          </button>
        </div>
      </section>
    </div>
  )
}

function InsightView({ insights, presets, onTryPreset }) {
  const [selectedScope, setSelectedScope] = useState('Semua')
  const [modelMetric, setModelMetric] = useState('r2')

  const luxuryPreset = presets.find((item) => item.name === 'Rumah mewah')
  const tinyPreset = presets.find((item) => item.name === 'Rumah mungil')
  const mlr = insights.models.find((m) => m.name.startsWith('MLR')) ?? insights.models[2]
  const activeRegion =
    selectedScope === 'Semua'
      ? null
      : (insights.regions.find((item) => item.name === selectedScope) ?? null)

  const activeR2 = activeRegion ? activeRegion.r2 : mlr.r2
  const activeMae = activeRegion ? activeRegion.mae : mlr.mae
  const activeRmse = activeRegion ? (activeRegion.rmse ?? mlr.rmse) : mlr.rmse
  const activeSampleCount = activeRegion ? activeRegion.n : insights.test_n

  const sortedCoefficients = useMemo(
    () => [...insights.coefficients].sort((a, b) => Math.abs(b.coefficient) - Math.abs(a.coefficient)),
    [insights.coefficients],
  )
  const maxCoef = Math.max(...sortedCoefficients.map((c) => Math.abs(c.coefficient)), 1)
  const metricMax = Math.max(
    ...insights.models.map((m) => Math.max(0, m[modelMetric] ?? 0)),
    0.01,
  )

  const metricCards = [
    {
      label: 'Akurasi Model (R²)',
      value: activeR2.toFixed(3).replace('.', ','),
      note: `${(Math.max(0, activeR2) * 100).toFixed(1).replace('.', ',')}% variasi harga dijelaskan`,
      bg: 'bg-[#EDE8F8]',
      icon: ChartIcon,
    },
    {
      label: 'Rata-rata Error (MAE)',
      value: rupiah(activeMae),
      note: `Selisih tipikal (${activeSampleCount} data uji)`,
      bg: 'bg-[#E5F5EC]',
      icon: BuildingIcon,
    },
    {
      label: 'Error Outlier (RMSE)',
      value: rupiah(activeRmse),
      note: activeRegion
        ? `Median wilayah ${rupiah(activeRegion.median)}`
        : 'Sensitif terhadap rumah mewah',
      bg: 'bg-[#FAF2DE]',
      icon: LandIcon,
    },
  ]

  const scopeOptions = ['Semua', ...insights.regions.map((r) => r.name)]
  const metricTabs = [
    { id: 'r2', label: 'R²', hint: 'Semakin tinggi semakin baik' },
    { id: 'mae', label: 'MAE', hint: 'Semakin kecil semakin akurat' },
    { id: 'rmse', label: 'RMSE', hint: 'Semakin kecil semakin stabil pada outlier' },
  ]
  const activeMetricTab = metricTabs.find((m) => m.id === modelMetric) ?? metricTabs[0]

  return (
    <div className="flex flex-1 flex-col gap-4">
      {/* Subtle Scope Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-[#6E737D]">
          Evaluasi pada <span className="tabular font-semibold text-[#141518]">{insights.test_n}</span> data uji ·{' '}
          <span className="tabular font-semibold text-[#141518]">{insights.train_n ?? 1499}</span> data latih
        </p>
        <div
          className="inline-flex items-center rounded-full bg-[#F6F7F9] p-0.5"
          role="group"
          aria-label="Filter metrik berdasarkan wilayah"
        >
          {scopeOptions.map((scope) => (
            <button
              key={scope}
              type="button"
              onClick={() => setSelectedScope(scope)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all ${
                selectedScope === scope
                  ? 'bg-white text-[#141518] shadow-[0_1px_3px_rgba(20,21,24,0.08)]'
                  : 'text-[#6E737D] hover:text-[#141518]'
              }`}
            >
              {scope}
            </button>
          ))}
        </div>
      </div>

      {/* Row 1: 3 Compact Pastel Metric Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        {metricCards.map((card) => {
          const Icon = card.icon
          return (
            <article
              key={card.label}
              className={`${card.bg} flex min-h-[124px] flex-col justify-between rounded-[20px] p-4.5 transition-transform duration-150 hover:-translate-y-0.5`}
            >
              <div key={`${selectedScope}-${card.value}`} className="value-pop">
                <p className="tabular text-[24px] font-bold leading-none tracking-[-0.02em] text-[#141518]">
                  {card.value}
                </p>
                <p className="mt-1.5 text-xs font-semibold text-[#141518]">{card.label}</p>
              </div>
              <div className="mt-3.5 flex items-center justify-between gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-white text-[#141518] shadow-[0_2px_6px_rgba(20,21,24,0.05)]">
                  <Icon className="h-4 w-4" />
                </div>
                <span className="text-right text-[11px] font-medium text-[#6E737D]">{card.note}</span>
              </div>
            </article>
          )
        })}
      </div>

      {/* Row 2: Evaluation Cards (7 cols) & Dark Honest Limitations Card (5 cols) */}
      <div className="grid flex-1 grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-7">
          {/* Model Comparison + Region Performance */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <section className="rounded-[20px] border border-[#ECEEF2] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[14px] font-bold text-[#141518]">Perbandingan Model</h2>
                <div className="inline-flex shrink-0 rounded-full bg-[#F6F7F9] p-0.5">
                  {metricTabs.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setModelMetric(item.id)}
                      className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold transition-all ${
                        modelMetric === item.id
                          ? 'bg-white text-[#141518] shadow-[0_1px_2px_rgba(20,21,24,0.08)]'
                          : 'text-[#6E737D] hover:text-[#141518]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
              <p key={modelMetric} className="value-pop mt-1 text-[11px] text-[#6E737D]">
                {activeMetricTab.hint}
              </p>

              <div className="mt-4 space-y-3">
                {insights.models.map((model) => {
                  const isBest = model.name.startsWith('MLR')
                  const val = model[modelMetric] ?? 0
                  const displayVal =
                    modelMetric === 'r2' ? val.toFixed(3).replace('.', ',') : rupiah(val)
                  return (
                    <div key={model.name}>
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className={isBest ? 'font-semibold text-[#141518]' : 'text-[#6E737D]'}>
                          {model.name}
                        </span>
                        <span
                          key={`${modelMetric}-${displayVal}`}
                          className="value-pop tabular shrink-0 font-bold text-[#141518]"
                        >
                          {displayVal}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#F6F7F9]">
                        <div
                          className={`bar-smooth h-full rounded-full ${
                            isBest ? 'bg-[#5B93FF]' : 'bg-[#D1D5DB]'
                          }`}
                          style={{ width: `${Math.max(4, (Math.max(0, val) / metricMax) * 100)}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>

            <section className="rounded-[20px] border border-[#ECEEF2] bg-white p-5">
              <h2 className="text-[14px] font-bold text-[#141518]">Performa per Wilayah</h2>
              <p className="mt-0.5 text-[11px] text-[#6E737D]">
                Klik wilayah untuk memfokuskan metrik di atas
              </p>

              <div className="mt-3.5 space-y-2.5">
                {insights.regions.map((region) => {
                  const isSelected = selectedScope === region.name
                  return (
                    <button
                      key={region.name}
                      type="button"
                      onClick={() =>
                        setSelectedScope((prev) => (prev === region.name ? 'Semua' : region.name))
                      }
                      className={`w-full rounded-2xl border p-3 text-left transition-all ${
                        isSelected
                          ? 'border-[#18191C] bg-[#F6F7F9]'
                          : 'border-[#ECEEF2] bg-white hover:border-[#D1D5DB] hover:bg-[#F6F7F9]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#18191C] text-white">
                            <HomeBadgeIcon className="h-3.5 w-3.5" />
                          </div>
                          <p className="truncate text-[13px] font-semibold text-[#141518]">
                            {region.name}
                          </p>
                        </div>
                        <span
                          className={`tabular shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            region.r2 >= 0.7
                              ? 'bg-[#E5F5EC] text-[#177A50]'
                              : 'bg-[#FAF2DE] text-[#9A6700]'
                          }`}
                        >
                          R² {region.r2.toFixed(3).replace('.', ',')}
                        </span>
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-2 border-t border-[#ECEEF2]/80 pt-2 text-[11px] text-[#6E737D]">
                        <span className="tabular">{region.n} data uji</span>
                        <span className="tabular font-semibold text-[#141518]">
                          MAE {rupiah(region.mae)}
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>
            </section>
          </div>

          {/* Feature Impact / Standardized Coefficients */}
          <section className="flex-1 rounded-[20px] border border-[#ECEEF2] bg-white p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-[14px] font-bold text-[#141518]">Pengaruh Tiap Fitur</h2>
                <p className="mt-0.5 text-[11px] text-[#6E737D]">
                  Perubahan estimasi per 1 simpangan baku, diurutkan dari dampak terbesar.
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-medium text-[#6E737D]">
                <span className="inline-flex items-center gap-1.5">
                  <i className="h-2 w-2 rounded-full bg-[#22A06B]" /> Berpengaruh nyata
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <i className="h-2 w-2 rounded-full bg-[#D1D5DB]" /> Belum signifikan
                </span>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {sortedCoefficients.map((row) => (
                <div key={row.name} className="grid grid-cols-[118px_1fr_92px] items-center gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#141518]">{row.name}</p>
                    <p className="text-[10.5px] text-[#9CA3AF]">{row.significance}</p>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#F6F7F9]">
                    <div
                      className={`h-full rounded-full ${
                        row.significant ? 'bg-[#22A06B]' : 'bg-[#D1D5DB]'
                      }`}
                      style={{
                        width: `${Math.max(4, (Math.abs(row.coefficient) / maxCoef) * 100)}%`,
                      }}
                    />
                  </div>
                  <span
                    className={`tabular text-right text-xs font-bold ${
                      row.significant
                        ? row.coefficient >= 0
                          ? 'text-[#141518]'
                          : 'text-[#D94E4E]'
                        : 'text-[#6E737D]'
                    }`}
                  >
                    {signed(row.coefficient)}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Dark Honest Limitations Callout Card */}
        <section className="relative flex flex-col justify-between overflow-hidden rounded-[22px] bg-[#18191C] p-6 text-white lg:col-span-5">
          <svg
            viewBox="0 0 220 180"
            className="pointer-events-none absolute -right-6 -bottom-6 h-44 w-52 opacity-[0.16]"
            fill="none"
            aria-hidden="true"
          >
            <rect
              x="44"
              y="30"
              width="150"
              height="96"
              rx="16"
              transform="rotate(-12 44 30)"
              stroke="white"
              strokeWidth="1.2"
            />
            <rect
              x="68"
              y="58"
              width="150"
              height="96"
              rx="16"
              transform="rotate(-4 68 58)"
              stroke="white"
              strokeWidth="1.2"
            />
          </svg>

          <div className="relative z-10">
            <h2 className="text-[19px] font-bold leading-snug tracking-[-0.02em]">
              Batasan{' '}
              <span className="mx-0.5 inline-block -rotate-2 rounded-lg border border-white/30 bg-white/10 px-2.5 py-0.5 text-[14px] font-bold">
                Jujur
              </span>{' '}
              Model
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-white/60">
              Hal penting yang perlu diperhatikan agar estimasi dibaca secara proporsional.
            </p>

            <ul className="mt-4 space-y-3 text-xs leading-relaxed text-white/75">
              <li className="rounded-2xl bg-white/[0.05] p-3.5">
                <p className="font-semibold text-white">Harga iklan, bukan transaksi aktual</p>
                <p className="mt-0.5 text-white/60">
                  Data bersumber dari harga penawaran listing sehingga mencerminkan ekspektasi penjual.
                </p>
              </li>
              <li className="rounded-2xl bg-white/[0.05] p-3.5">
                <p className="font-semibold text-white">Tanpa variabel mikro-lokasi</p>
                <p className="mt-0.5 text-white/60">
                  Kelurahan elite, lebar jalan, bebas banjir, dan kondisi renovasi belum ada di dataset.
                </p>
              </li>
              <li className="rounded-2xl bg-white/[0.05] p-3.5">
                <p className="font-semibold text-white">Ekstrem &amp; asumsi linearitas</p>
                <p className="mt-0.5 text-white/60">
                  Rumah sangat kecil bisa memicu prediksi negatif, sedangkan rumah mewah di atas Rp 40 M cenderung meleset.
                </p>
              </li>
            </ul>
          </div>

          <div className="relative z-10 mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onTryPreset(luxuryPreset)}
              disabled={!luxuryPreset}
              className="rounded-full bg-[#BFD8FF] px-5 py-2.5 text-xs font-bold text-[#141518] transition-colors hover:bg-[#D6E6FF] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Uji Rumah Mewah
            </button>
            <button
              type="button"
              onClick={() => onTryPreset(tinyPreset)}
              disabled={!tinyPreset}
              className="rounded-full border border-white/20 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Uji Rumah Mungil
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}

export default App
