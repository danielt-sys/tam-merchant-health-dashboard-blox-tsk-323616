import logging

from fastapi import APIRouter

from backend.db import execute_query
from backend.models import ASRDataPoint, MetricsResponse

logger = logging.getLogger(__name__)
router = APIRouter()

MERCHANT_FILTER = (
    "MERCHANT_TOKEN = %(merchant_id)s OR CAST(MERCHANT_ID AS VARCHAR) = %(merchant_id)s"
)


@router.get("/api/merchant/{merchant_id}/metrics", response_model=MetricsResponse)
def get_metrics(merchant_id: str) -> MetricsResponse:
    """Return ASR, GPV, and other metric trends for a merchant."""

    # --- Cash App Pay metrics ---
    cap_asr_rows: list[dict] = []
    try:
        cap_asr_rows = execute_query(
            f"""
            SELECT
                CAST(CREATED_AT AS DATE) AS REPORT_DATE,
                SUM(CASE WHEN IS_SUCCESS THEN 1 ELSE 0 END) AS SUCCESSFUL_TRANSACTIONS,
                COUNT(*) AS TOTAL_TRANSACTIONS,
                SUM(CASE WHEN IS_SUCCESS THEN 1 ELSE 0 END) * 100.0 / NULLIF(COUNT(*), 0) AS ASR,
                SUM(CASE WHEN IS_GPV THEN AMOUNT_CENTS ELSE 0 END) / 100.0 AS GPV
            FROM APP_CASH.APP.CASH_APP_PAY_TRANSACTIONS
            WHERE ({MERCHANT_FILTER})
            AND CREATED_AT >= DATEADD(day, -90, CURRENT_DATE())
            GROUP BY CAST(CREATED_AT AS DATE)
            ORDER BY REPORT_DATE
            LIMIT 1000
            """,
            {"merchant_id": merchant_id},
        )
    except Exception:
        logger.exception("Failed to query CAP transaction metrics")

    cap_asr_data = [
        ASRDataPoint(
            report_date=row["REPORT_DATE"],
            asr=row.get("ASR"),
            gpv=row.get("GPV"),
            total_transactions=row.get("TOTAL_TRANSACTIONS"),
            successful_transactions=row.get("SUCCESSFUL_TRANSACTIONS"),
        )
        for row in cap_asr_rows
    ]

    cap_gpv_total = sum(row.get("GPV") or 0 for row in cap_asr_rows)
    cap_total_txns = sum(row.get("TOTAL_TRANSACTIONS") or 0 for row in cap_asr_rows)
    cap_success_txns = sum(row.get("SUCCESSFUL_TRANSACTIONS") or 0 for row in cap_asr_rows)
    cap_asr_overall = (cap_success_txns / cap_total_txns * 100) if cap_total_txns else None
    cap_error_rate = (100.0 - cap_asr_overall) if cap_asr_overall is not None else None

    # --- Afterpay metrics from order master ---
    ap_rows: list[dict] = []
    try:
        ap_rows = execute_query(
            """
            SELECT
                CAST(ORDER_DATE AS DATE) AS REPORT_DATE,
                COUNT(*) AS TOTAL_TRANSACTIONS,
                SUM(CASE WHEN SETTLED = TRUE THEN 1 ELSE 0 END) AS SUCCESSFUL_TRANSACTIONS,
                SUM(CASE WHEN SETTLED = TRUE THEN 1 ELSE 0 END) * 100.0
                    / NULLIF(COUNT(*), 0) AS ASR,
                SUM(ORDER_AMOUNT_USD) AS GPV,
                SUM(CASE WHEN CHARGEBACK = TRUE THEN 1 ELSE 0 END) AS CHARGEBACKS
            FROM AP_CUR_BI_G.CURATED_ANALYTICS_GREEN.CUR_C_M_ORDER_MASTER
            WHERE MERCHANT_ID = %(merchant_id)s
            AND ORDER_DATE >= DATEADD(day, -90, CURRENT_DATE())
            GROUP BY CAST(ORDER_DATE AS DATE)
            ORDER BY REPORT_DATE
            LIMIT 1000
            """,
            {"merchant_id": merchant_id},
        )
    except Exception:
        logger.exception("Failed to query Afterpay order metrics")

    ap_asr_data = [
        ASRDataPoint(
            report_date=row["REPORT_DATE"],
            asr=row.get("ASR"),
            gpv=row.get("GPV"),
            total_transactions=row.get("TOTAL_TRANSACTIONS"),
            successful_transactions=row.get("SUCCESSFUL_TRANSACTIONS"),
        )
        for row in ap_rows
    ]

    ap_gpv_total = sum(row.get("GPV") or 0 for row in ap_rows)
    ap_total_txns = sum(row.get("TOTAL_TRANSACTIONS") or 0 for row in ap_rows)
    ap_success_txns = sum(row.get("SUCCESSFUL_TRANSACTIONS") or 0 for row in ap_rows)
    ap_asr_overall = (ap_success_txns / ap_total_txns * 100) if ap_total_txns else None
    ap_error_rate = (100.0 - ap_asr_overall) if ap_asr_overall is not None else None

    ap_total_chargebacks = sum(row.get("CHARGEBACKS") or 0 for row in ap_rows)
    ap_dispute_rate = (
        (ap_total_chargebacks / ap_total_txns * 100) if ap_total_txns else None
    )

    return MetricsResponse(
        asr_data=cap_asr_data,
        gpv_total=cap_gpv_total if cap_gpv_total else None,
        asr_overall=cap_asr_overall,
        error_rate=cap_error_rate,
        dispute_rate=None,
        ap_asr_data=ap_asr_data,
        ap_gpv_total=ap_gpv_total if ap_gpv_total else None,
        ap_asr_overall=ap_asr_overall,
        ap_error_rate=ap_error_rate,
        ap_dispute_rate=ap_dispute_rate,
    )
