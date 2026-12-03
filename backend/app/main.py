from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import model
from .schemas import HouseSpecs

app = FastAPI(title="EstiHome API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/presets")
def presets():
    return model.PRESETS


@app.get("/api/cases")
def cases(mode: str = "curated", wilayah: str | None = None, n: int = 4):
    if mode == "random":
        return model.sample_cases(wilayah=wilayah, n=max(1, min(8, n)))
    return model.CASES


@app.get("/api/insights")
def insights():
    return model.insights()


@app.post("/api/predict")
def predict(specs: HouseSpecs):
    return model.predict(
        specs.lt, specs.lb, specs.kt, specs.km, specs.garasi, specs.wilayah
    )
