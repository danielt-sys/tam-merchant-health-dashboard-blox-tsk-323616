import logging

from fastapi import APIRouter

from backend.db import execute_query
from backend.models import FeaturesResponse

logger = logging.getLogger(__name__)
router = APIRouter()

MERCHANT_FILTER = (
    "MERCHANT_TOKEN = %(merchant_id)s OR CAST(MERCHANT_ID AS VARCHAR) = %(merchant_id)s"
)


@router.get("/api/merchant/{merchant_id}/features", response_model=FeaturesResponse)
def get_features(merchant_id: str) -> FeaturesResponse:
    """Return feature adoption status for a merchant."""
    ap_features = None
    ap_channel_rows: list[dict] = []
    cap_features = None

    # Afterpay merchant features from D_MERCHANT
    try:
        ap_rows = execute_query(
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
        ap_features = ap_rows[0] if ap_rows else None
    except Exception:
        logger.exception("Failed to query AP merchant features")

    # CAP features from merchants snapshot table
    try:
        cap_rows = execute_query(
            f"""
            SELECT MERCHANT_TOKEN, MERCHANT_ID, MERCHANT_NAME,
                   MERCHANT_SEGMENT, MCC, MERCHANT_CATEGORY
            FROM CASH_COMMERCE.PROD.CASH_APP_PAY_MERCHANTS_SNAPSHOT
            WHERE {MERCHANT_FILTER}
            LIMIT 1
            """,
            {"merchant_id": merchant_id},
        )
        cap_features = cap_rows[0] if cap_rows else None
    except Exception:
        logger.exception("Failed to query CAP merchant features")

    return FeaturesResponse(
        ap_features=ap_features,
        ap_channels=ap_channel_rows,
        cap_features=cap_features,
    )
