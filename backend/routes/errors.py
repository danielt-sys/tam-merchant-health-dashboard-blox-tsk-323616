import logging

from fastapi import APIRouter

from backend.db import execute_query
from backend.models import ErrorEntry, ErrorsResponse

logger = logging.getLogger(__name__)
router = APIRouter()

MERCHANT_FILTER = (
    "MERCHANT_TOKEN = %(merchant_id)s OR CAST(MERCHANT_ID AS VARCHAR) = %(merchant_id)s"
)


@router.get("/api/merchant/{merchant_id}/errors", response_model=ErrorsResponse)
def get_errors(merchant_id: str) -> ErrorsResponse:
    """Return top transaction error codes for a merchant."""
    try:
        rows = execute_query(
            f"""
            SELECT
                EXTERNAL_FAILURE_REASON_CLEAN,
                FAILURE_REASON,
                DETAILED_FAILURE_REASON,
                COUNT(*) AS cnt
            FROM APP_CASH.APP.CASH_APP_PAY_TRANSACTIONS
            WHERE ({MERCHANT_FILTER})
            AND CREATED_AT >= DATEADD(day, -90, CURRENT_DATE())
            AND IS_SUCCESS = false
            AND FAILURE_REASON IS NOT NULL
            GROUP BY EXTERNAL_FAILURE_REASON_CLEAN, FAILURE_REASON, DETAILED_FAILURE_REASON
            ORDER BY cnt DESC
            LIMIT 10
            """,
            {"merchant_id": merchant_id},
        )
    except Exception:
        logger.exception("Failed to query transaction errors")
        rows = []

    errors = [
        ErrorEntry(
            error_reason=row.get("EXTERNAL_FAILURE_REASON_CLEAN"),
            failure_reason=row.get("FAILURE_REASON"),
            detailed_failure_reason=row.get("DETAILED_FAILURE_REASON"),
            count=row.get("cnt", 0),
        )
        for row in rows
    ]

    return ErrorsResponse(errors=errors)
