import { useEffect, useState } from 'react'

// Backend base URL, override with VITE_API_BASE when needed
const API = import.meta.env.VITE_API_BASE ?? 'http://127.0.0.1:8000'

const TABS = ['Taksir', 'Tantang Model', 'Insight']

// House specs below are sent as-is to the API
const DEFAULTS = { lt: 165, lb: 217, kt: 4, km: 3, garasi: true, wilayah: 'Tebet' }

const toB = (rupiah) => rupiah / 1e9

const bil = (value, digits = 2) =>
  value.toLocaleString('id-ID', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })

const rupiah = (value) => `Rp${bil(toB(value))} M`

const signed = (value) =>
  `${value >= 0 ? '+' : '−'}Rp${bil(Math.abs(toB(value)))} M`

const SHORT_LABEL = {
  'Harga dasar': 'Dasar',
  'Luas tanah': 'Tanah',
  'Luas bangunan': 'Bangunan',
  'Kamar tidur': 'KT',
  'Kamar mandi': 'KM',
  Garasi: 'Garasi',
  Taksiran: 'Total',
}

function App() {
  const [tab, setTab] = useState(TABS[0])
  const [specs, setSpecs] = useState(DEFAULTS)
  const [result, setResult] = useState(null)
  const [presets, setPresets] = useState([])
  const [cases, setCases] = useState([])
  const [insights, setInsights] = useState(null)
  const [error, setError] = useState('')

  // Static payloads load once
  useEffect(() => {
    fetch(`${API}/api/presets`)
      .then((response) => response.json())
      .then(setPresets)
      .catch(() => setError(`Backend tidak merespons di ${API}`))
    fetch(`${API}/api/cases`)
      .then((response) => response.json())
      .then(setCases)
      .catch(() => {})
    fetch(`${API}/api/insights`)
      .then((response) => response.json())
      .then(setInsights)
      .catch(() => {})
  }, [])

  // Every slider change hits the predict endpoint
  useEffect(() => {
    const controller = new AbortController()
    fetch(`${API}/api/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(specs),
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error('Prediksi gagal'))))
      .then((data) => {
        setResult(data)
        setError('')
      })
      .catch((problem) => {
        if (problem.name !== 'AbortError') setError(problem.message)
      })
    return () => controller.abort()
  }, [specs])

  const update = (patch) => setSpecs((current) => ({ ...current, ...patch }))

  return (
    <div className="min-h-screen">
      <header className="mx-auto max-w-6xl px-6 pt-10 pb-6">
        <p className="text-xs text-muted">Data Mining · Kelompok 3</p>
        <h1 className="mt-1 text-4xl font-semibold tracking-tight">EstiHome</h1>
        <p className="mt-2 max-w-xl text-sm text-muted">
          Estimasi harga jual rumah di Tebet dan Jakarta Selatan dari 1.874 iklan.
          Masukkan spesifikasi, lihat taksiran beserta rentang wajarnya.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {['Model MLR', '5 fitur', 'R² 0,597', '1.874 iklan'].map((pill) => (
            <span
              key={pill}
              className="rounded-full border border-line bg-card px-2.5 py-1 text-[11px] text-muted"
            >
              {pill}
            </span>
          ))}
        </div>
      </header>

      <nav className="mx-auto max-w-6xl px-6">
        <div className="flex gap-6 border-b border-line">
          {TABS.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setTab(name)}
              className={`-mb-px border-b-2 pb-2 pt-1 text-sm transition-colors ${
                tab === name
                  ? 'border-accent text-ink'
                  : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {name}
            </button>
          ))}
        </div>
      </nav>

      <main className="mx-auto max-w-6xl space-y-4 px-6 py-6">
        {error && (
          <div className="rounded-xl border border-accent/30 bg-accent/5 px-4 py-3 text-sm text-accent">
            {error}. Jalankan backend dulu:{' '}
            <code className="text-xs">uvicorn app.main:app --reload</code>
          </div>
        )}

        {tab === 'Taksir' && (
          <TaksirTab
            specs={specs}
            update={update}
            presets={presets}
            result={result}
            insights={insights}
          />
        )}
        {tab === 'Tantang Model' && <CasesTab cases={cases} />}
        {tab === 'Insight' && <InsightTab insights={insights} />}
      </main>

      <footer className="mx-auto max-w-6xl px-6 pb-10">
        <p className="text-center text-[11px] text-muted">
          Sumber data: Kaggle, Daftar Harga Rumah (Wisnu Anggara). Demo Project Akhir Data
          Mining, Universitas Sebelas Maret.
        </p>
      </footer>
    </div>
  )
}

function Card({ title, subtitle, children, className = '' }) {
  return (
    <section
      className={`rounded-2xl border border-line bg-card p-5 shadow-[0_1px_2px_rgba(30,42,50,0.04)] ${className}`}
    >
      {title && <h2 className="text-sm font-semibold">{title}</h2>}
      {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
      <div className={title ? 'mt-4' : ''}>{children}</div>
    </section>
  )
}

function Slider({ label, value, min, max, step = 5, unit, onChange }) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between text-xs text-muted">
        {label}
        <span className="tabular text-sm font-medium text-ink">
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
        className="mt-2 w-full cursor-pointer"
      />
    </label>
  )
}

function TaksirTab({ specs, update, presets, result, insights }) {
  const regionStats =
    insights?.regions?.find((region) => region.name === specs.wilayah) ?? null

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-[1fr_1.15fr]">
        <Card title="Spesifikasi rumah" subtitle="Pilih preset demo atau atur manual.">
          <div className="grid grid-cols-2 gap-2">
            {presets.map((preset) => (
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
                className="rounded-full border border-line px-3 py-1.5 text-xs text-ink transition-colors hover:border-accent hover:text-accent"
              >
                {preset.name}
              </button>
            ))}
          </div>

          <div className="mt-5 space-y-4">
            <div>
              <span className="text-xs text-muted">Wilayah pembanding</span>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {['Tebet', 'Jakarta Selatan'].map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => update({ wilayah: name })}
                    className={`rounded-lg border px-2 py-1.5 text-xs transition-colors ${
                      specs.wilayah === name
                        ? 'border-ink bg-ink text-bg'
                        : 'border-line text-muted hover:border-ink hover:text-ink'
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>

            <Slider
              label="Luas tanah"
              value={specs.lt}
              min={20}
              max={1500}
              unit=" m²"
              onChange={(lt) => update({ lt })}
            />
            <Slider
              label="Luas bangunan"
              value={specs.lb}
              min={20}
              max={1200}
              unit=" m²"
              onChange={(lb) => update({ lb })}
            />
            <div className="grid grid-cols-2 gap-3">
              <Slider
                label="Kamar tidur"
                value={specs.kt}
                min={1}
                max={10}
                step={1}
                onChange={(kt) => update({ kt })}
              />
              <Slider
                label="Kamar mandi"
                value={specs.km}
                min={1}
                max={10}
                step={1}
                onChange={(km) => update({ km })}
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-muted">
              <input
                type="checkbox"
                checked={specs.garasi}
                onChange={(event) => update({ garasi: event.target.checked })}
                className="h-4 w-4 accent-[#C25B3F]"
              />
              Garasi
            </label>
            <p className="text-[11px] text-muted">
              Di luar LT 140–964 m² atau LB 190–951 m², model mulai tidak stabil.
            </p>
          </div>
        </Card>

        {result && <ResultCard result={result} wilayah={specs.wilayah} regionStats={regionStats} />}
      </div>

      {result && (
        <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
          <Card
            title="Dari mana angka ini?"
            subtitle="Kontribusi tiap fitur terhadap taksiran (model linear)."
          >
            <Waterfall rows={result.waterfall} />
            <p className="mt-3 text-[11px] text-muted">
              Harga dasar = rumah dengan semua fitur rata-rata dan tanpa garasi. Angka ini
              tinggi karena rata-rata ditarik rumah mewah.
            </p>
          </Card>

          <Card
            title="Rumah mirip di data latih"
            subtitle="Tiga iklan dengan spesifikasi terdekat, bukan harga terdekat."
          >
            <ul className="divide-y divide-line">
              {result.comparables.map((row, index) => (
                <li key={index} className="flex items-start justify-between gap-3 py-2.5">
                  <div>
                    <p className="tabular text-sm font-semibold">{rupiah(row.price)}</p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {Math.round(row.lt)}/{Math.round(row.lb)} m² · {Math.round(row.kt)} KT ·{' '}
                      {Math.round(row.km)} KM · {row.garasi ? 'garasi' : 'tanpa garasi'}
                    </p>
                  </div>
                  <span className="rounded-full border border-line px-2 py-0.5 text-[10px] text-muted">
                    mirip
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[11px] text-muted">
              Pembanding diambil dari 1.499 data latih. Jika model jauh dari pembanding,
              percayai rentangnya, bukan satu angkanya.
            </p>
          </Card>
        </div>
      )}

      <p className="text-xs leading-relaxed text-muted">
        Cara membaca: angka besar adalah titik tengah, bukan kepastian. Rentang tipikal
        menunjukkan 50% error historis model pada wilayah tersebut. Ini alat penyaring awal,
        bukan appraisal resmi.
      </p>
    </>
  )
}

function ResultCard({ result, wilayah, regionStats }) {
  const { price, raw_price, badge, range } = result
  const badgeTone = {
    good: 'border-teal/40 text-teal',
    warn: 'border-[#E9B872]/50 text-[#E9B872]',
    bad: 'border-[#E08B72]/50 text-[#E08B72]',
  }[badge.level]

  const hasRange = raw_price > 0
  const lo = Math.min(range.p10, price) * 0.9
  const hi = Math.max(range.p90, price) * 1.1
  const percent = (value) => Math.max(0, Math.min(100, ((value - lo) / (hi - lo)) * 100))

  return (
    <section className="rounded-2xl bg-ink p-6 text-bg">
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs text-bg/55">Taksiran harga</span>
        <span className={`rounded-full border px-2.5 py-1 text-[10px] ${badgeTone}`}>
          {badge.text}
        </span>
      </div>

      <p className="tabular mt-3 font-display text-5xl leading-none">
        Rp{bil(toB(price))}
        <span className="ml-1.5 font-sans text-sm text-bg/50">miliar</span>
      </p>

      {hasRange ? (
        <>
          <div className="relative mt-6 h-2 rounded-full bg-bg/10">
            <div
              className="absolute inset-y-0 rounded-full bg-bg/20"
              style={{ left: `${percent(range.p10)}%`, width: `${percent(range.p90) - percent(range.p10)}%` }}
            />
            <div
              className="absolute inset-y-0 rounded-full bg-accent"
              style={{ left: `${percent(range.p25)}%`, width: `${percent(range.p75) - percent(range.p25)}%` }}
            />
            <div
              className="absolute -top-1 h-4 w-0.5 bg-bg"
              style={{ left: `${percent(price)}%` }}
            />
          </div>
          <div className="tabular mt-2 flex justify-between text-[10px] text-bg/50">
            <span>P10 · Rp{bil(toB(range.p10))} M</span>
            <span>P90 · Rp{bil(toB(range.p90))} M</span>
          </div>
          <p className="mt-3 text-xs text-bg/80">
            Rentang tipikal 50%:{' '}
            <b className="font-semibold text-bg">
              Rp{bil(toB(range.p25))}–{bil(toB(range.p75))} M
            </b>
          </p>
        </>
      ) : (
        <p className="mt-6 text-xs leading-relaxed text-bg/80">
          Model memberi nilai negatif untuk rumah sebesar ini, jadi tidak ada rentang yang
          bisa ditampilkan.
        </p>
      )}

      <p className="tabular mt-2 text-[11px] text-bg/60">
        Median {wilayah} Rp{bil(toB(regionStats?.median ?? 0))} M · MAE model Rp
        {bil(toB(regionStats?.mae ?? 0))} M
      </p>
      <p className="mt-4 border-t border-bg/10 pt-3 text-[10px] text-bg/40">
        Model MLR · 5 fitur · R² {regionStats?.r2?.toFixed(3) ?? '0,597'} pada data uji
      </p>
    </section>
  )
}

function Waterfall({ rows }) {
  const values = rows.flatMap((row) => [toB(row.start), toB(row.end)])
  const lo = Math.min(0, ...values)
  const hi = Math.max(0, ...values)
  const span = hi - lo || 1
  const colors = {
    base: 'bg-[#C9C2B5]',
    neg: 'bg-accent',
    pos: 'bg-teal',
    total: 'bg-ink',
  }

  return (
    <div>
      <div className="flex h-40 items-stretch gap-1.5">
        {rows.map((row, index) => {
          const start = toB(row.start)
          const end = toB(row.end)
          const bottom = ((Math.min(start, end) - lo) / span) * 100
          const height = (Math.abs(end - start) / span) * 100
          return (
            <div key={index} className="relative flex-1">
              <div
                className={`absolute w-full rounded ${colors[row.kind]}`}
                style={{ bottom: `${bottom}%`, height: `${Math.max(height, 0.8)}%` }}
                title={`${row.label}: ${signed(row.value)}`}
              />
            </div>
          )
        })}
      </div>
      <div className="mt-2 flex gap-1.5">
        {rows.map((row, index) => (
          <div key={index} className="flex-1 text-center">
            <p className="tabular text-[10px] text-ink">
              {row.kind === 'pos' || row.kind === 'neg'
                ? signed(row.value)
                : `Rp${bil(toB(row.value))}`}
            </p>
            <p className="text-[10px] text-muted">{SHORT_LABEL[row.label] ?? row.label}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

function CasesTab({ cases }) {
  const [revealed, setRevealed] = useState({})

  const reset = () => setRevealed({})

  return (
    <>
      <Card
        title="Tantang model"
        subtitle="Empat rumah nyata dari data uji. Tebak harganya sebelum dibuka."
      >
        <button
          type="button"
          onClick={reset}
          className="rounded-full border border-line px-3 py-1.5 text-xs text-ink transition-colors hover:border-accent hover:text-accent"
        >
          Sembunyikan semua
        </button>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        {cases.map((item, index) => {
          const open = Boolean(revealed[index])
          const predicted = Math.max(0, item.predicted)
          const error = Math.abs(item.predicted - item.actual) / item.actual
          return (
            <Card key={item.label}>
              <p className="text-[11px] text-muted">{item.label}</p>
              <p className="mt-1 text-base font-semibold">
                {item.lt} m² tanah · {item.lb} m² bangunan
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {item.kt} KT · {item.km} KM · {item.garasi ? 'garasi' : 'tanpa garasi'}
              </p>

              {open ? (
                <div className="mt-4 border-t border-line pt-3">
                  <p className="tabular font-display text-2xl leading-none">
                    Rp{bil(toB(item.actual))}
                    <span className="ml-1 font-sans text-xs text-muted">miliar</span>
                  </p>
                  <p className="tabular mt-2 text-xs text-muted">
                    {item.predicted < 0
                      ? `Model: −Rp${bil(toB(Math.abs(item.predicted)))} M (dibatasi Rp0) · prediksi mentah negatif`
                      : `Model Rp${bil(toB(predicted))} M · selisih ${(error * 100).toFixed(0)}%`}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-muted">{item.lesson}</p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setRevealed((current) => ({ ...current, [index]: true }))}
                  className="mt-4 w-full rounded-full border border-line py-2 text-xs text-ink transition-colors hover:border-accent hover:text-accent"
                >
                  Buka harga
                </button>
              )}
            </Card>
          )
        })}
      </div>
    </>
  )
}

function InsightTab({ insights }) {
  if (!insights) return <Card>Memuat metrik…</Card>

  const mlr = insights.models.find((model) => model.name.startsWith('MLR'))
  const maxR2 = Math.max(...insights.models.map((model) => model.r2), 0.01)
  const maxCoef = Math.max(...insights.coefficients.map((row) => Math.abs(row.coefficient)))

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ['MAE', `Rp${bil(toB(mlr.mae))} M`],
          ['RMSE', `Rp${bil(toB(mlr.rmse))} M`],
          ['R²', mlr.r2.toFixed(3).replace('.', ',')],
        ].map(([label, value]) => (
          <Card key={label}>
            <p className="tabular font-display text-3xl leading-none">{value}</p>
            <p className="mt-1 text-xs text-muted">{label}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="R² per model" subtitle={`Evaluasi pada ${insights.test_n} data uji.`}>
          <div className="space-y-3">
            {insights.models.map((model) => (
              <div key={model.name}>
                <div className="flex items-baseline justify-between text-xs">
                  <span className="text-muted">{model.name}</span>
                  <span className="tabular font-medium">{model.r2.toFixed(3)}</span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-line/60">
                  <div
                    className={`h-2 rounded-full ${
                      model.name.startsWith('MLR') ? 'bg-accent' : 'bg-[#D8D2C6]'
                    }`}
                    style={{ width: `${Math.max(0, (model.r2 / maxR2) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Tebet vs Jakarta Selatan" subtitle="Wilayah dengan kesulitan berbeda.">
          <ul className="divide-y divide-line">
            {insights.regions.map((region) => (
              <li key={region.name} className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <p className="text-sm font-medium">{region.name}</p>
                  <p className="tabular mt-0.5 text-[11px] text-muted">
                    n = {region.n} · MAE Rp{bil(toB(region.mae))} M
                  </p>
                </div>
                <span className="rounded-full border border-line px-2 py-0.5 text-[10px] text-muted">
                  R² {region.r2.toFixed(3)}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[11px] text-muted">
            Jakarta Selatan jauh lebih sulit karena harga antarlingkungan sangat beragam dan
            lokasi mikro tidak ada di dataset.
          </p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        <Card
          title="Koefisien model"
          subtitle="Miliar Rp per 1 simpangan baku. Warna gelap = signifikan."
        >
          <div className="space-y-2.5">
            {insights.coefficients.map((row) => (
              <div key={row.name}>
                <div className="flex items-baseline justify-between text-xs">
                  <span className="text-muted">{row.name}</span>
                  <span className="tabular font-medium">
                    {row.coefficient >= 0 ? '+' : '−'}
                    {bil(Math.abs(toB(row.coefficient)))} M
                  </span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-line/60">
                  <div
                    className={`h-2 rounded-full ${row.significant ? 'bg-teal' : 'bg-[#D8D2C6]'}`}
                    style={{
                      width: `${Math.max(2, (Math.abs(row.coefficient) / maxCoef) * 100)}%`,
                    }}
                  />
                </div>
                <p className="mt-0.5 text-[10px] text-muted">{row.significance}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Batasan yang perlu disebut">
          <ul className="space-y-3 text-xs leading-relaxed text-muted">
            <li>
              <b className="font-semibold text-ink">Harga iklan, bukan transaksi.</b> Estimasi
              mendekati harga penawaran.
            </li>
            <li>
              <b className="font-semibold text-ink">Tanpa lokasi mikro.</b> Kelurahan, jarak ke
              pusat bisnis, dan kondisi bangunan tidak ada di dataset.
            </li>
            <li>
              <b className="font-semibold text-ink">Rumah mewah meleset.</b> Di atas Rp40 M,
              model cenderung underestimasi berat.
            </li>
            <li>
              <b className="font-semibold text-ink">Linear.</b> Hubungan tanah–harga tidak
              selalu lurus, terutama untuk tanah sangat besar.
            </li>
          </ul>
        </Card>
      </div>
    </>
  )
}

export default App
