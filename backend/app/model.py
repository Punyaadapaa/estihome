from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.neighbors import NearestNeighbors

DATA_DIR = Path(__file__).resolve().parents[1] / "data"
TRAIN_PATH = DATA_DIR / "dataset_train_setelah_preprocessing.csv"
TEST_PATH = DATA_DIR / "dataset_test_setelah_preprocessing.csv"

FEATURES = ["LT", "LB", "KT", "KM", "GRS_ADA"]
NUMERIC = ["LT", "LB", "KT", "KM"]
REGIONS = ["Tebet", "Jakarta Selatan"]

# Scaler parameters from the preprocessing notebook, fit on the train set
MEAN = {"LT": 381.06, "LB": 377.78, "KT": 4.56, "KM": 3.75}
SD = {"LT": 434.65, "LB": 368.73, "KT": 1.83, "KM": 1.74}

train = pd.read_csv(TRAIN_PATH)
test = pd.read_csv(TEST_PATH)

model = LinearRegression().fit(train[FEATURES], train["HARGA"])
slr = LinearRegression().fit(train[["LT"]], train["HARGA"])
coef = {name: float(value) for name, value in zip(FEATURES, model.coef_)}
intercept = float(model.intercept_)

# Distance threshold for the "outside training range" badge
_neighbors = NearestNeighbors(n_neighbors=2).fit(train[FEATURES])
_distances, _ = _neighbors.kneighbors(train[FEATURES])
NN_THRESHOLD = float(np.percentile(_distances[:, 1], 95))

test_pred = model.predict(test[FEATURES])
_ratios = test.assign(pred=test_pred, ratio=test["HARGA"] / test_pred)
_ratios = _ratios[(_ratios["pred"] > 0) & (_ratios["ratio"] > 0)]
RATIO_Q = {
    region: group["ratio"].quantile([0.10, 0.25, 0.75, 0.90]).to_dict()
    for region, group in _ratios.groupby("WILAYAH")
}
RATIO_Q["Semua"] = _ratios["ratio"].quantile([0.10, 0.25, 0.75, 0.90]).to_dict()

FEATURE_LABELS = {
    "LT": "Luas tanah",
    "LB": "Luas bangunan",
    "KT": "Kamar tidur",
    "KM": "Kamar mandi",
    "GRS_ADA": "Garasi",
}

COEF_SIGNIFICANCE = {
    "LT": "p < 0.001",
    "LB": "p < 0.001",
    "KM": "p = 0.008",
    "KT": "p = 0.213",
    "GRS_ADA": "p = 0.102",
}


def metrics(actual, predicted) -> dict:
    return {
        "mae": float(mean_absolute_error(actual, predicted)),
        "rmse": float(np.sqrt(mean_squared_error(actual, predicted))),
        "r2": float(r2_score(actual, predicted)),
    }


def to_z(lt: float, lb: float, kt: float, km: float, garasi: bool) -> np.ndarray:
    return np.array([
        (lt - MEAN["LT"]) / SD["LT"],
        (lb - MEAN["LB"]) / SD["LB"],
        (kt - MEAN["KT"]) / SD["KT"],
        (km - MEAN["KM"]) / SD["KM"],
        1.0 if garasi else 0.0,
    ])


def predict_raw(lt, lb, kt, km, garasi) -> float:
    row = pd.DataFrame([to_z(lt, lb, kt, km, garasi)], columns=FEATURES)
    return float(model.predict(row)[0])


def nearest_distance(z: np.ndarray) -> float:
    matrix = train[FEATURES].to_numpy()
    return float(np.sqrt(((matrix - z) ** 2).sum(axis=1)).min())


def comparables(z: np.ndarray, wilayah: str, k: int = 16) -> list:
    subset = train[train["WILAYAH"] == wilayah]
    matrix = subset[FEATURES].to_numpy()
    distance = np.sqrt(((matrix - z) ** 2).sum(axis=1))
    rows = subset.iloc[np.argsort(distance)[:k]]
    result = []
    for index, row in rows.iterrows():
        specs = {name: float(row[name] * SD[name] + MEAN[name]) for name in NUMERIC}
        result.append({
            "price": float(row["HARGA"]),
            "lt": specs["LT"],
            "lb": specs["LB"],
            "kt": specs["KT"],
            "km": specs["KM"],
            "garasi": bool(row["GRS_ADA"]),
            "distance": float(distance[subset.index.get_loc(index)]),
        })
    return result


def waterfall(z: np.ndarray) -> list:
    rows = [{
        "label": "Harga dasar",
        "kind": "base",
        "start": 0.0,
        "end": intercept,
        "value": intercept,
    }]
    running = intercept
    for index, name in enumerate(FEATURES):
        contribution = coef[name] * z[index]
        rows.append({
            "label": FEATURE_LABELS[name],
            "kind": "pos" if contribution >= 0 else "neg",
            "start": running,
            "end": running + contribution,
            "value": contribution,
        })
        running += contribution
    rows.append({
        "label": "Taksiran",
        "kind": "total",
        "start": 0.0,
        "end": running,
        "value": running,
    })
    return rows


def region_summary(wilayah: str) -> dict:
    subset = test[test["WILAYAH"] == wilayah]
    stats = metrics(subset["HARGA"], model.predict(subset[FEATURES]))
    return {
        "name": wilayah,
        "n": int(len(subset)),
        "median": float(train.loc[train["WILAYAH"] == wilayah, "HARGA"].median()),
        **stats,
    }


def predict(lt: float, lb: float, kt: float, km: float, garasi: bool, wilayah: str) -> dict:
    z = to_z(lt, lb, kt, km, garasi)
    raw = predict_raw(lt, lb, kt, km, garasi)
    price = max(0.0, raw)
    distance = nearest_distance(z)

    quantiles = RATIO_Q.get(wilayah, RATIO_Q["Semua"])
    price_range = {f"p{int(q * 100)}": price * quantiles[q] for q in (0.10, 0.25, 0.75, 0.90)}

    if raw <= 0:
        badge = {"level": "bad", "text": "Prediksi mentah negatif, dibatasi nol"}
    elif distance > NN_THRESHOLD:
        badge = {"level": "warn", "text": "Di luar jangkauan data"}
    elif wilayah == "Tebet":
        badge = {"level": "good", "text": "Akurasi relatif tinggi"}
    else:
        badge = {"level": "warn", "text": "Pasar heterogen"}

    return {
        "price": price,
        "raw_price": raw,
        "badge": badge,
        "range": price_range,
        "nearest_distance": distance,
        "waterfall": waterfall(z),
        "comparables": comparables(z, wilayah),
        "region": region_summary(wilayah),
    }


def insights() -> dict:
    baseline = metrics(test["HARGA"], np.full(len(test), train["HARGA"].mean()))
    return {
        "test_n": int(len(test)),
        "train_n": int(len(train)),
        "models": [
            {"name": "Baseline", **baseline},
            {"name": "SLR (LT)", **metrics(test["HARGA"], slr.predict(test[["LT"]]))},
            {"name": "MLR (5 fitur)", **metrics(test["HARGA"], test_pred)},
        ],
        "regions": [region_summary(name) for name in REGIONS],
        "coefficients": [
            {
                "name": FEATURE_LABELS[name],
                "coefficient": coef[name],
                "significance": COEF_SIGNIFICANCE[name],
                "significant": name in ("LT", "LB", "KM"),
            }
            for name in FEATURES
        ],
    }


PRESETS = [
    {"name": "Tebet median", "lt": 165, "lb": 217, "kt": 4, "km": 3, "garasi": True, "wilayah": "Tebet"},
    {"name": "Jaksel median", "lt": 400, "lb": 411, "kt": 4, "km": 4, "garasi": True, "wilayah": "Jakarta Selatan"},
    {"name": "Rumah mungil", "lt": 25, "lb": 40, "kt": 2, "km": 2, "garasi": False, "wilayah": "Tebet"},
    {"name": "Rumah mewah", "lt": 900, "lb": 700, "kt": 6, "km": 6, "garasi": True, "wilayah": "Jakarta Selatan"},
]

# Real rows from the test set, used by the guessing game
CASES = [
    {
        "label": "Rumah 1 - Tebet",
        "wilayah": "Tebet",
        "lt": 137, "lb": 180, "kt": 5, "km": 4, "garasi": True,
        "actual": 4.60e9,
        "lesson": "Spesifikasi mendekati median. Model meleset sekitar 5 persen.",
    },
    {
        "label": "Rumah 2 - Jakarta Selatan",
        "wilayah": "Jakarta Selatan",
        "lt": 384, "lb": 425, "kt": 5, "km": 4, "garasi": True,
        "actual": 13.00e9,
        "lesson": "Model hampir tepat. Ini segmen yang paling cocok untuk alat ini.",
    },
    {
        "label": "Rumah 3 - Jakarta Selatan",
        "wilayah": "Jakarta Selatan",
        "lt": 1944, "lb": 1944, "kt": 5, "km": 4, "garasi": True,
        "actual": 24.30e9,
        "lesson": "Tanah sangat besar, harga tidak naik linear. Model overestimasi berat.",
    },
    {
        "label": "Rumah 4 - Tebet",
        "wilayah": "Tebet",
        "lt": 25, "lb": 40, "kt": 2, "km": 2, "garasi": False,
        "actual": 0.43e9,
        "lesson": "Prediksi mentah negatif. Tanpa clipping, hasilnya tidak masuk akal.",
    },
]

for case in CASES:
    case["predicted"] = predict_raw(
        case["lt"], case["lb"], case["kt"], case["km"], case["garasi"]
    )


def _case_lesson(actual: float, predicted: float, wilayah: str, lt: int) -> str:
    if predicted < 0:
        return "Prediksi mentah negatif karena rumah sangat kecil; sistem membatasi hasil ke Rp 0."
    error = abs(predicted - actual) / max(actual, 1.0)
    if error <= 0.12:
        return f"Prediksi sangat dekat (selisih {error * 100:.0f}%). Spesifikasi berada di zona padat data latih {wilayah}."
    if error <= 0.25:
        return f"Cukup mendekati (selisih {error * 100:.0f}%), masih wajar mengingat variasi kondisi bangunan dan lokasi mikro."
    if predicted > actual:
        if lt > 900:
            return "Tanah sangat luas membuat model linear overestimasi karena harga per m² tidak naik lurus."
        return f"Model overestimasi ({error * 100:.0f}%). Harga aktual lebih rendah kemungkinan karena lokasi mikro atau kondisi properti."
    return f"Model underestimasi ({error * 100:.0f}%). Properti di {wilayah} ini kemungkinan punya nilai lokasi premium yang tidak tercatat di 5 fitur fisik."


def sample_cases(wilayah: str | None = None, n: int = 4) -> list:
    subset = test[test["WILAYAH"] == wilayah] if wilayah in REGIONS else test
    if len(subset) == 0:
        subset = test

    # Stratified sample across price quartiles so every round feels varied
    ordered = subset.sort_values("HARGA")
    count = min(n, len(ordered))
    edges = np.linspace(0, len(ordered), count + 1, dtype=int)
    picked = [
        ordered.iloc[edges[i]:edges[i + 1]].sample(n=1).iloc[0]
        for i in range(count)
        if edges[i + 1] > edges[i]
    ]

    items = []
    for idx, row in enumerate(picked, start=1):
        lt = max(20, int(round(row["LT"] * SD["LT"] + MEAN["LT"])))
        lb = max(20, int(round(row["LB"] * SD["LB"] + MEAN["LB"])))
        kt = max(1, int(round(row["KT"] * SD["KT"] + MEAN["KT"])))
        km = max(1, int(round(row["KM"] * SD["KM"] + MEAN["KM"])))
        garasi = bool(row["GRS_ADA"])
        region = str(row["WILAYAH"])
        actual = float(row["HARGA"])
        predicted = predict_raw(lt, lb, kt, km, garasi)
        items.append({
            "label": f"Uji #{idx} - {region}",
            "wilayah": region,
            "lt": lt,
            "lb": lb,
            "kt": kt,
            "km": km,
            "garasi": garasi,
            "actual": actual,
            "predicted": predicted,
            "lesson": _case_lesson(actual, predicted, region, lt),
        })
    return items
