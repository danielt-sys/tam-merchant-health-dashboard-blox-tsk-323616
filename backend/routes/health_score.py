import logging

from fastapi import APIRouter

from backend.db import execute_query
from backend.models import HealthFactor, HealthScoreResponse

logger = logging.getLogger(__name__)
router = APIRouter()

CAP_MERCHANT_FILTER = (
    "MERCHANT_TOKEN = %(merchant_id)s OR CAST(MERCHANT_ID AS VARCHAR) = %(merchant_id)s"
)

CAP_WEIGHTS = {
    "asr": 0.30,
    "gpv_trend": 0.20,
    "error_rate": 0.20,
    "dispute_rate": 0.10,
    "support_cases": 0.10,
    "feature_adoption": 0.05,
    "risk_grade": 0.05,
}

AP_WEIGHTS = {
    "asr": 0.20,
    "gpv_trend": 0.20,
    "error_rate": 0.15,
    "dispute_rate": 0.20,
    "support_cases": 0.10,
    "feature_adoption": 0.10,
    "risk_grade": 0.05,
}

TAM_QUEUES = (
    "'Strategic Technical Accounts Queue', 'AP Global Merchant Services'"
)


def _normalize_asr(asr: float | None) -> float:
    if asr is None:
        return 50.0
    return max(0.0, min(100.0, asr))


def _normalize_error_rate(error_rate: float | None) -> float:
    if error_rate is None:
        return 50.0
    return max(0.0, min(100.0, 100.0 - error_rate))


def _normalize_dispute_rate(dispute_rate: float | None) -> float:
    if dispute_rate is None:
        return 50.0
    score = 100.0 - (dispute_rate * 20.0)
    return max(0.0, min(100.0, score))


def _normalize_case_count(count: int) -> float:
    score = 100.0 - (count * 2.0)
    return max(0.0, min(100.0, score))


def _normalize_feature_adoption(enabled: int, total: int) -> float:
    if total == 0:
        return 50.0
    return (enabled / total) * 100.0


def _compute_score(product: str, raw_values: dict) -> HealthScoreResponse:
    weights = CAP_WEIGHTS if product == "cash_app_pay" else AP_WEIGHTS

    normalizers = {
        "asr": lambda v: _normalize_asr(v),
        "gpv_trend": lambda v: max(0.0, min(100.0, 50.0 + (v or 0) * 10.0)),
        "error_rate": lambda v: _normalize_error_rate(v),
        "dispute_rate": lambda v: _normalize_dispute_rate(v),
        "support_cases": lambda v: _normalize_case_count(v or 0),
        "feature_adoption": lambda v: v if v is not None else 50.0,
        "risk_grade": lambda v: max(0.0, min(100.0, v)) if v is not None else 50.0,
    }

    factors = []
    total = 0.0

    for key, weight in weights.items():
        raw = raw_values.get(key)
        normalized = normalizers[key](raw)
        weighted = weight * normalized
        total += weighted
        factors.append(
            HealthFactor(
                name=key,
                weight=weight,
                raw_value=raw,
                normalized_score=round(normalized, 2),
                weighted_score=round(weighted, 2),
            )
        )

    return HealthScoreResponse(
        score=round(total),
        product=product,
        factors=factors,
    )


def _fetch_cap_raw_values(merchant_id: str) -> dict:
    raw_values: dict = {}

    try:
        asr_rows = execute_query(
            f"""
            SELECT
                SUM(CASE WHEN IS_SUCCESS THEN 1 ELSE 0 END) * 100.0
                    / NULLIF(COUNT(*), 0) AS AVG_ASR
            FROM APP_CASH.APP.CASH_APP_PAY_TRANSACTIONS
            WHERE ({CAP_MERCHANT_FILTER})
            AND CREATED_AT >= DATEADD(day, -30, CURRENT_DATE())
            """,
            {"merchant_id": merchant_id},
        )
        raw_values["asr"] = asr_rows[0].get("AVG_ASR") if asr_rows else None
    except Exception:
        logger.exception("Failed to query CAP ASR")
        raw_values["asr"] = None

    try:
        gpv_rows = execute_query(
            f"""
            SELECT
                SUM(CASE WHEN CREATED_AT >= DATEADD(day, -30, CURRENT_DATE()) AND IS_GPV
                    THEN AMOUNT_CENTS ELSE 0 END) / 100.0 AS RECENT,
                SUM(CASE WHEN CREATED_AT < DATEADD(day, -30, CURRENT_DATE())
                    AND CREATED_AT >= DATEADD(day, -60, CURRENT_DATE()) AND IS_GPV
                    THEN AMOUNT_CENTS ELSE 0 END) / 100.0 AS PRIOR
            FROM APP_CASH.APP.CASH_APP_PAY_TRANSACTIONS
            WHERE ({CAP_MERCHANT_FILTER})
            AND CREATED_AT >= DATEADD(day, -60, CURRENT_DATE())
            """,
            {"merchant_id": merchant_id},
        )
        if gpv_rows and gpv_rows[0].get("PRIOR"):
            recent = gpv_rows[0].get("RECENT") or 0
            prior = gpv_rows[0].get("PRIOR") or 1
            raw_values["gpv_trend"] = ((recent - prior) / prior) * 100 if prior else 0
        else:
            raw_values["gpv_trend"] = None
    except Exception:
        logger.exception("Failed to query CAP GPV trend")
        raw_values["gpv_trend"] = None

    try:
        error_rows = execute_query(
            f"""
            SELECT
                SUM(CASE WHEN IS_SUCCESS = false THEN 1 ELSE 0 END) * 100.0
                    / NULLIF(COUNT(*), 0) AS ERROR_RATE
            FROM APP_CASH.APP.CASH_APP_PAY_TRANSACTIONS
            WHERE ({CAP_MERCHANT_FILTER})
            AND CREATED_AT >= DATEADD(day, -30, CURRENT_DATE())
            """,
            {"merchant_id": merchant_id},
        )
        raw_values["error_rate"] = error_rows[0].get("ERROR_RATE") if error_rows else None
    except Exception:
        logger.exception("Failed to query CAP error rate")
        raw_values["error_rate"] = None

    raw_values["dispute_rate"] = None
    raw_values["feature_adoption"] = None
    raw_values["risk_grade"] = None

    return raw_values


def _fetch_ap_raw_values(merchant_id: str) -> dict:
    raw_values: dict = {}

    try:
        asr_rows = execute_query(
            """
            SELECT
                SUM(CASE WHEN SETTLED = TRUE THEN 1 ELSE 0 END) * 100.0
                    / NULLIF(COUNT(*), 0) AS AVG_ASR
            FROM AP_CUR_BI_G.CURATED_ANALYTICS_GREEN.CUR_C_M_ORDER_MASTER
            WHERE MERCHANT_ID = %(merchant_id)s
            AND ORDER_DATE >= DATEADD(day, -30, CURRENT_DATE())
            """,
            {"merchant_id": merchant_id},
        )
        raw_values["asr"] = asr_rows[0].get("AVG_ASR") if asr_rows else None
    except Exception:
        logger.exception("Failed to query AP ASR")
        raw_values["asr"] = None

    try:
        gpv_rows = execute_query(
            """
            SELECT
                SUM(CASE WHEN ORDER_DATE >= DATEADD(day, -30, CURRENT_DATE())
                    THEN ORDER_AMOUNT_USD ELSE 0 END) AS RECENT,
                SUM(CASE WHEN ORDER_DATE < DATEADD(day, -30, CURRENT_DATE())
                    AND ORDER_DATE >= DATEADD(day, -60, CURRENT_DATE())
                    THEN ORDER_AMOUNT_USD ELSE 0 END) AS PRIOR
            FROM AP_CUR_BI_G.CURATED_ANALYTICS_GREEN.CUR_C_M_ORDER_MASTER
            WHERE MERCHANT_ID = %(merchant_id)s
            AND ORDER_DATE >= DATEADD(day, -60, CURRENT_DATE())
            """,
            {"merchant_id": merchant_id},
        )
        if gpv_rows and gpv_rows[0].get("PRIOR"):
            recent = gpv_rows[0].get("RECENT") or 0
            prior = gpv_rows[0].get("PRIOR") or 1
            raw_values["gpv_trend"] = ((recent - prior) / prior) * 100 if prior else 0
        else:
            raw_values["gpv_trend"] = None
    except Exception:
        logger.exception("Failed to query AP GPV trend")
        raw_values["gpv_trend"] = None

    try:
        error_rows = execute_query(
            """
            SELECT
                COUNT(*) AS TOTAL,
                SUM(CASE WHEN SETTLED = FALSE THEN 1 ELSE 0 END) AS ERRORS
            FROM AP_CUR_BI_G.CURATED_ANALYTICS_GREEN.CUR_C_M_ORDER_MASTER
            WHERE MERCHANT_ID = %(merchant_id)s
            AND ORDER_DATE >= DATEADD(day, -30, CURRENT_DATE())
            """,
            {"merchant_id": merchant_id},
        )
        if error_rows and error_rows[0].get("TOTAL"):
            total = error_rows[0]["TOTAL"]
            errors = error_rows[0].get("ERRORS") or 0
            raw_values["error_rate"] = (errors / total * 100) if total else None
        else:
            raw_values["error_rate"] = None
    except Exception:
        logger.exception("Failed to query AP error rate")
        raw_values["error_rate"] = None

    try:
        dispute_rows = execute_query(
            """
            SELECT
                COUNT(*) AS TOTAL,
                SUM(CASE WHEN CHARGEBACK = TRUE THEN 1 ELSE 0 END) AS CHARGEBACKS
            FROM AP_CUR_BI_G.CURATED_ANALYTICS_GREEN.CUR_C_M_ORDER_MASTER
            WHERE MERCHANT_ID = %(merchant_id)s
            AND ORDER_DATE >= DATEADD(day, -90, CURRENT_DATE())
            """,
            {"merchant_id": merchant_id},
        )
        if dispute_rows and dispute_rows[0].get("TOTAL"):
            total = dispute_rows[0]["TOTAL"]
            chargebacks = dispute_rows[0].get("CHARGEBACKS") or 0
            raw_values["dispute_rate"] = (chargebacks / total * 100) if total else None
        else:
            raw_values["dispute_rate"] = None
    except Exception:
        logger.exception("Failed to query AP dispute rate")
        raw_values["dispute_rate"] = None

    # Support cases via TAM queues
    try:
        name_rows = execute_query(
            """
            SELECT TRADING_NAME
            FROM AP_RAW_GREEN.GREEN.D_MERCHANT
            WHERE ID = %(merchant_id)s
            LIMIT 1
            """,
            {"merchant_id": merchant_id},
        )
        merchant_name = name_rows[0].get("TRADING_NAME") if name_rows else None

        if merchant_name:
            case_rows = execute_query(
                f"""
                SELECT COUNT(*) AS CASE_COUNT
                FROM SUPPORT_DE.CRM.SQUARE_SALESFORCE_CASE c
                JOIN SUPPORT_DE.CRM.SQUARE_SALESFORCE_ACCOUNT a
                  ON a.ID = c.ACCOUNT_ID
                WHERE a.NAME ILIKE '%%' || %(merchant_name)s || '%%'
                  AND c.LAST_ASSIGNED_QUEUE_NAME IN ({TAM_QUEUES})
                  AND c.IS_DELETED = FALSE
                  AND c._FIVETRAN_DELETED = FALSE
                  AND c.CREATED_DATE_UTC >= DATEADD(day, -90, CURRENT_DATE())
                """,
                {"merchant_name": merchant_name},
            )
            raw_values["support_cases"] = (
                case_rows[0].get("CASE_COUNT") if case_rows else 0
            )
        else:
            raw_values["support_cases"] = 0
    except Exception:
        logger.exception("Failed to query AP support cases for health score")
        raw_values["support_cases"] = 0

    # Feature adoption from D_MERCHANT
    try:
        feat_rows = execute_query(
            """
            SELECT CHANNEL_ENABLED_ONLINE, CHANNEL_ENABLED_INSTORE,
                   CROSS_BORDER_ENABLED_ONLINE, RECURRING_PAYMENTS_ENABLED,
                   CHARGE_AT_SHIP
            FROM AP_RAW_GREEN.GREEN.D_MERCHANT
            WHERE ID = %(merchant_id)s
            LIMIT 1
            """,
            {"merchant_id": merchant_id},
        )
        if feat_rows:
            row = feat_rows[0]
            features = [
                row.get("CHANNEL_ENABLED_ONLINE"),
                row.get("CHANNEL_ENABLED_INSTORE"),
                row.get("CROSS_BORDER_ENABLED_ONLINE"),
                row.get("RECURRING_PAYMENTS_ENABLED"),
                row.get("CHARGE_AT_SHIP"),
            ]
            total = len(features)
            enabled = sum(1 for f in features if f is True)
            raw_values["feature_adoption"] = _normalize_feature_adoption(enabled, total)
        else:
            raw_values["feature_adoption"] = None
    except Exception:
        logger.exception("Failed to query AP feature adoption")
        raw_values["feature_adoption"] = None

    raw_values["risk_grade"] = None

    return raw_values


@router.get("/api/merchant/{merchant_id}/health-score", response_model=HealthScoreResponse)
def get_health_score(merchant_id: str, product: str = "cash_app_pay") -> HealthScoreResponse:
    """Compute weighted health score for a merchant."""
    if product == "afterpay":
        raw_values = _fetch_ap_raw_values(merchant_id)
    else:
        raw_values = _fetch_cap_raw_values(merchant_id)

        # Support cases count (CAP path uses the old AP Salesforce table)
        try:
            case_rows = execute_query(
                f"""
                SELECT COUNT(*) AS CASE_COUNT
                FROM SUPPORT_DE.CRM.SQUARE_SALESFORCE_CASE c
                JOIN SUPPORT_DE.CRM.SQUARE_SALESFORCE_ACCOUNT a
                  ON a.ID = c.ACCOUNT_ID
                WHERE (a.NAME ILIKE '%%' || %(merchant_id)s || '%%'
                       OR c.ACCOUNT_ID = %(merchant_id)s)
                  AND c.LAST_ASSIGNED_QUEUE_NAME IN ({TAM_QUEUES})
                  AND c.IS_DELETED = FALSE
                  AND c._FIVETRAN_DELETED = FALSE
                  AND c.CREATED_DATE_UTC >= DATEADD(day, -90, CURRENT_DATE())
                """,
                {"merchant_id": merchant_id},
            )
            raw_values["support_cases"] = (
                case_rows[0].get("CASE_COUNT") if case_rows else 0
            )
        except Exception:
            logger.exception("Failed to query CAP support cases")
            raw_values["support_cases"] = 0

    return _compute_score(product, raw_values)
