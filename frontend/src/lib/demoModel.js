export const DEFAULTS = {
  lt: 165,
  lb: 217,
  kt: 4,
  km: 3,
  garasi: true,
  wilayah: 'Tebet',
}

export const DEMO_PRESETS = [
  { name: 'Tebet median', lt: 165, lb: 217, kt: 4, km: 3, garasi: true, wilayah: 'Tebet' },
  { name: 'Jaksel median', lt: 400, lb: 411, kt: 4, km: 4, garasi: true, wilayah: 'Jakarta Selatan' },
  { name: 'Rumah mungil', lt: 25, lb: 40, kt: 2, km: 2, garasi: false, wilayah: 'Tebet' },
  { name: 'Rumah mewah', lt: 900, lb: 700, kt: 6, km: 6, garasi: true, wilayah: 'Jakarta Selatan' },
]

export const DEMO_CASES = [
  {
    label: 'Rumah 1 · Tebet',
    wilayah: 'Tebet',
    lt: 137,
    lb: 180,
    kt: 5,
    km: 4,
    garasi: true,
    actual: 4.6e9,
    predicted: 4.8429e9,
    lesson: 'Spesifikasi mendekati median Tebet. Model MLR hanya meleset sekitar 5% dari harga penawaran.',
  },
  {
    label: 'Rumah 2 · Jakarta Selatan',
    wilayah: 'Jakarta Selatan',
    lt: 384,
    lb: 425,
    kt: 5,
    km: 4,
    garasi: true,
    actual: 13.0e9,
    predicted: 13.1556e9,
    lesson: 'Segmen menengah dengan distribusi data rapat adalah area kerja model yang paling konsisten.',
  },
  {
    label: 'Rumah 3 · Jakarta Selatan',
    wilayah: 'Jakarta Selatan',
    lt: 1944,
    lb: 1944,
    kt: 5,
    km: 4,
    garasi: true,
    actual: 24.3e9,
    predicted: 65.3800e9,
    lesson: 'Pada lahan sangat besar, hubungan luas dan harga tidak lagi linear sehingga model overestimasi berat.',
  },
  {
    label: 'Rumah 4 · Tebet',
    wilayah: 'Tebet',
    lt: 25,
    lb: 40,
    kt: 2,
    km: 2,
    garasi: false,
    actual: 0.43e9,
    predicted: -0.7368e9,
    lesson: 'Prediksi mentah bernilai negatif; tanpa pembatasan ke nol, regresi linear tidak masuk akal di ekor bawah.',
  },
]

export const DEMO_INSIGHTS = {
  train_n: 1499,
  test_n: 375,
  models: [
    { name: 'Baseline', r2: -0.002, mae: 9.51e9, rmse: 15.65e9 },
    { name: 'SLR (LT)', r2: 0.494, mae: 4.92e9, rmse: 11.12e9 },
    { name: 'MLR (5 fitur)', r2: 0.597, mae: 4.26e9, rmse: 9.92e9 },
  ],
  regions: [
    { name: 'Tebet', n: 189, median: 5.0e9, mae: 1.73e9, r2: 0.844 },
    { name: 'Jakarta Selatan', n: 186, median: 12.75e9, mae: 6.83e9, r2: 0.491 },
  ],
  coefficients: [
    { name: 'Luas tanah', coefficient: 10.43e9, significance: 'p < 0.001', significant: true },
    { name: 'Luas bangunan', coefficient: 3.59e9, significance: 'p < 0.001', significant: true },
    { name: 'Kamar tidur', coefficient: -0.52e9, significance: 'p = 0.213', significant: false },
    { name: 'Kamar mandi', coefficient: 1.12e9, significance: 'p = 0.008', significant: true },
    { name: 'Garasi', coefficient: 1.09e9, significance: 'p = 0.102', significant: false },
  ],
}

// Scaler parameters from preprocessing notebook
const MEAN = { lt: 381.06, lb: 377.78, kt: 4.56, km: 3.75 }
const SD = { lt: 434.65, lb: 368.73, kt: 1.83, km: 1.74 }
const INTERCEPT = 11.50015809251375e9
const COEF = {
  lt: 10.425832353165068e9,
  lb: 3.5938896276796575e9,
  kt: -0.5177573649573382e9,
  km: 1.121882994062613e9,
  garasi: 1.0879387643460941e9,
}

const RATIO_Q = {
  Tebet: { p10: 0.584920036937195, p25: 0.7419963416057489, p75: 1.0714683017976698, p90: 1.2865600763655785 },
  'Jakarta Selatan': { p10: 0.583327364446687, p25: 0.7225479747599585, p75: 1.1902978868454661, p90: 1.5345991789180677 },
}

const SAMPLE_POOL = {
  Tebet: [
    { price: 0.85e9, lt: 48, lb: 65, kt: 2, km: 1, garasi: false },
    { price: 1.95e9, lt: 84, lb: 110, kt: 3, km: 2, garasi: true },
    { price: 3.45e9, lt: 120, lb: 155, kt: 4, km: 3, garasi: true },
    { price: 4.35e9, lt: 150, lb: 200, kt: 3, km: 3, garasi: true },
    { price: 4.6e9, lt: 160, lb: 210, kt: 4, km: 3, garasi: true },
    { price: 5.1e9, lt: 175, lb: 220, kt: 4, km: 3, garasi: true },
    { price: 6.4e9, lt: 220, lb: 270, kt: 5, km: 4, garasi: true },
    { price: 8.9e9, lt: 310, lb: 360, kt: 5, km: 4, garasi: true },
    { price: 13.8e9, lt: 480, lb: 450, kt: 6, km: 5, garasi: true },
  ],
  'Jakarta Selatan': [
    { price: 2.3e9, lt: 95, lb: 125, kt: 3, km: 2, garasi: true },
    { price: 4.9e9, lt: 170, lb: 215, kt: 4, km: 3, garasi: true },
    { price: 7.8e9, lt: 290, lb: 320, kt: 4, km: 4, garasi: true },
    { price: 9.6e9, lt: 380, lb: 400, kt: 4, km: 4, garasi: true },
    { price: 11.4e9, lt: 420, lb: 430, kt: 5, km: 4, garasi: true },
    { price: 14.5e9, lt: 520, lb: 500, kt: 5, km: 5, garasi: true },
    { price: 21.8e9, lt: 780, lb: 640, kt: 6, km: 5, garasi: true },
    { price: 27.5e9, lt: 920, lb: 720, kt: 6, km: 6, garasi: true },
    { price: 36.0e9, lt: 1150, lb: 880, kt: 7, km: 6, garasi: true },
  ],
}

function toZ(specs) {
  return {
    lt: (specs.lt - MEAN.lt) / SD.lt,
    lb: (specs.lb - MEAN.lb) / SD.lb,
    kt: (specs.kt - MEAN.kt) / SD.kt,
    km: (specs.km - MEAN.km) / SD.km,
    garasi: specs.garasi ? 1 : 0,
  }
}

function euclideanDistance(a, b) {
  return Math.sqrt(
    (a.lt - b.lt) ** 2 +
      (a.lb - b.lb) ** 2 +
      (a.kt - b.kt) ** 2 +
      (a.km - b.km) ** 2 +
      (a.garasi - b.garasi) ** 2,
  )
}

// Client-side MLR fallback used when FastAPI backend is offline
export function simulatePredict(specs) {
  const z = toZ(specs)
  const items = [
    { key: 'lt', label: 'Luas tanah', value: COEF.lt * z.lt },
    { key: 'lb', label: 'Luas bangunan', value: COEF.lb * z.lb },
    { key: 'kt', label: 'Kamar tidur', value: COEF.kt * z.kt },
    { key: 'km', label: 'Kamar mandi', value: COEF.km * z.km },
    { key: 'garasi', label: 'Garasi', value: COEF.garasi * z.garasi },
  ]

  const waterfall = [
    { label: 'Harga dasar', kind: 'base', start: 0, end: INTERCEPT, value: INTERCEPT },
  ]
  let running = INTERCEPT
  for (const item of items) {
    waterfall.push({
      label: item.label,
      kind: item.value >= 0 ? 'pos' : 'neg',
      start: running,
      end: running + item.value,
      value: item.value,
    })
    running += item.value
  }
  waterfall.push({
    label: 'Taksiran',
    kind: 'total',
    start: 0,
    end: running,
    value: running,
  })

  const rawPrice = running
  const price = Math.max(0, rawPrice)
  const q = RATIO_Q[specs.wilayah] ?? RATIO_Q.Tebet
  const range = {
    p10: price * q.p10,
    p25: price * q.p25,
    p75: price * q.p75,
    p90: price * q.p90,
  }

  const pool = SAMPLE_POOL[specs.wilayah] ?? SAMPLE_POOL.Tebet
  const comparables = pool
    .map((row) => ({
      ...row,
      distance: euclideanDistance(z, toZ(row)),
    }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 4)

  const outOfRange =
    specs.lt < 80 || specs.lt > 964 || specs.lb < 90 || specs.lb > 951 || specs.kt >= 8 || specs.km >= 8

  let badge
  if (rawPrice <= 0) {
    badge = { level: 'bad', text: 'Prediksi mentah negatif, dibatasi nol' }
  } else if (outOfRange) {
    badge = { level: 'warn', text: 'Di luar jangkauan data latih' }
  } else if (specs.wilayah === 'Tebet') {
    badge = { level: 'good', text: 'Akurasi relatif tinggi' }
  } else {
    badge = { level: 'warn', text: 'Pasar heterogen' }
  }

  const region =
    DEMO_INSIGHTS.regions.find((item) => item.name === specs.wilayah) ?? DEMO_INSIGHTS.regions[0]

  return {
    price,
    raw_price: rawPrice,
    badge,
    range,
    nearest_distance: comparables[0]?.distance ?? 0,
    waterfall,
    comparables,
    region,
  }
}
