import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.routes import cases, errors, features, health_score, merchant, metrics

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)

app = FastAPI(title="Merchant Health Dashboard API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(merchant.router)
app.include_router(metrics.router)
app.include_router(errors.router)
app.include_router(cases.router)
app.include_router(features.router)
app.include_router(health_score.router)


@app.get("/health")
def health_check() -> dict:
    return {"status": "ok"}
