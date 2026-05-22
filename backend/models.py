from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel


class MerchantProfile(BaseModel):
    merchant_id: str
    merchant_name: str | None = None
    status: str | None = None
    vertical: str | None = None
    created_at: datetime | None = None
    has_cap: bool = False
    has_ap: bool = False
    cap_merchant_token: str | None = None
    ap_merchant_id: str | None = None
    merchant_segment: str | None = None
    mcc: str | None = None
    merchant_category: str | None = None


class ASRDataPoint(BaseModel):
    report_date: date
    asr: float | None = None
    gpv: float | None = None
    total_transactions: int | None = None
    successful_transactions: int | None = None


class MetricsResponse(BaseModel):
    asr_data: list[ASRDataPoint] = []
    gpv_total: float | None = None
    asr_overall: float | None = None
    error_rate: float | None = None
    dispute_rate: float | None = None
    ap_asr_data: list[ASRDataPoint] = []
    ap_gpv_total: float | None = None
    ap_asr_overall: float | None = None
    ap_error_rate: float | None = None
    ap_dispute_rate: float | None = None


class ErrorEntry(BaseModel):
    error_reason: str | None = None
    failure_reason: str | None = None
    detailed_failure_reason: str | None = None
    count: int = 0


class ErrorsResponse(BaseModel):
    errors: list[ErrorEntry] = []


class SupportCase(BaseModel):
    case_number: str | None = None
    subject: str | None = None
    category: str | None = None
    priority: str | None = None
    status: str | None = None
    created_date: datetime | None = None
    last_modified_date: datetime | None = None
    routing_category: str | None = None
    selected_category: str | None = None
    queue: str | None = None
    account_name: str | None = None
    source: str = "unknown"


class CasesResponse(BaseModel):
    cases: list[SupportCase] = []
    open_cases_count: int = 0
    days_since_contact: int | None = None


class FeaturesResponse(BaseModel):
    ap_features: dict | None = None
    ap_channels: list[dict] = []
    cap_features: dict | None = None


class HealthFactor(BaseModel):
    name: str
    weight: float
    raw_value: float | None = None
    normalized_score: float = 0.0
    weighted_score: float = 0.0


class HealthScoreResponse(BaseModel):
    score: int = 0
    product: str = ""
    factors: list[HealthFactor] = []
