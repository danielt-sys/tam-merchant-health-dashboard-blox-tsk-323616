import logging

from fastapi import APIRouter, HTTPException

from backend.db import execute_query
from backend.models import MerchantProfile

logger = logging.getLogger(__name__)
router = APIRouter()

MERCHANT_FILTER = (
    "MERCHANT_TOKEN = %(merchant_id)s OR CAST(MERCHANT_ID AS VARCHAR) = %(merchant_id)s"
)


@router.get("/api/merchant/{merchant_id}", response_model=MerchantProfile)
def get_merchant(merchant_id: str) -> MerchantProfile:
    """Look up a merchant by ID or token across CAP and AP."""
    # Check cross-brand linkage
    try:
        cross_brand = execute_query(
            """
            SELECT DISTINCT MERCHANT_TOKEN, AP_MERCHANT_ID
            FROM CASH_COMMERCE.PROD.CASH_APP_AFTERPAY_ORDERS
            WHERE MERCHANT_TOKEN = %(merchant_id)s OR AP_MERCHANT_ID = %(merchant_id)s
            LIMIT 1
            """,
            {"merchant_id": merchant_id},
        )
    except Exception:
        logger.exception("Failed to query cross-brand linkage")
        cross_brand = []

    has_cap = False
    has_ap = False
    cap_token = None
    ap_id = None

    if cross_brand:
        row = cross_brand[0]
        cap_token = row.get("MERCHANT_TOKEN")
        ap_id = row.get("AP_MERCHANT_ID")
        has_cap = cap_token is not None
        has_ap = ap_id is not None

    # Try CAP merchant profile from snapshot table
    try:
        cap_profile = execute_query(
            f"""
            SELECT MERCHANT_TOKEN, MERCHANT_ID, MERCHANT_NAME, CREATED_AT,
                   MERCHANT_SEGMENT, MCC, MERCHANT_CATEGORY,
                   CAP_MERCHANT_TOKEN, CAP_BRAND_TOKEN
            FROM CASH_COMMERCE.PROD.CASH_APP_PAY_MERCHANTS_SNAPSHOT
            WHERE {MERCHANT_FILTER}
            LIMIT 1
            """,
            {"merchant_id": merchant_id},
        )
    except Exception:
        logger.exception("Failed to query CAP merchant profile")
        cap_profile = []

    # Try AP merchant profile
    try:
        ap_profile = execute_query(
            """
            SELECT ID, COMPANY_NAME, MERCHANT_STATUS, MERCHANT_CATEGORY
            FROM AP_RAW_GREEN.GREEN.D_MERCHANT
            WHERE ID = %(merchant_id)s
            LIMIT 1
            """,
            {"merchant_id": merchant_id},
        )
    except Exception:
        logger.exception("Failed to query AP merchant profile")
        ap_profile = []

    if not cap_profile and not ap_profile and not cross_brand:
        raise HTTPException(status_code=404, detail="Merchant not found")

    merchant_name = None
    status = None
    vertical = None
    created_at = None
    merchant_segment = None
    mcc = None
    merchant_category = None

    if cap_profile:
        has_cap = True
        cap_token = cap_token or cap_profile[0].get("MERCHANT_TOKEN")
        merchant_name = cap_profile[0].get("MERCHANT_NAME")
        merchant_segment = cap_profile[0].get("MERCHANT_SEGMENT")
        status = merchant_segment  # Use MERCHANT_SEGMENT as status
        created_at = cap_profile[0].get("CREATED_AT")
        mcc = cap_profile[0].get("MCC")
        merchant_category = cap_profile[0].get("MERCHANT_CATEGORY")

    if ap_profile:
        has_ap = True
        ap_id = ap_id or ap_profile[0].get("ID")
        if ap_id is not None:
            ap_id = str(ap_id)
        merchant_name = merchant_name or ap_profile[0].get("COMPANY_NAME")
        status = status or ap_profile[0].get("MERCHANT_STATUS")
        vertical = ap_profile[0].get("MERCHANT_CATEGORY")

    return MerchantProfile(
        merchant_id=merchant_id,
        merchant_name=merchant_name,
        status=status,
        vertical=vertical,
        created_at=created_at,
        has_cap=has_cap,
        has_ap=has_ap,
        cap_merchant_token=cap_token,
        ap_merchant_id=ap_id,
        merchant_segment=merchant_segment,
        mcc=mcc,
        merchant_category=merchant_category,
    )
