import logging
from datetime import datetime, timezone

from fastapi import APIRouter

from backend.db import execute_query
from backend.models import CasesResponse, SupportCase

logger = logging.getLogger(__name__)
router = APIRouter()

TAM_QUEUES = (
    "'Strategic Technical Accounts Queue', 'AP Global Merchant Services'"
)


@router.get("/api/merchant/{merchant_id}/cases", response_model=CasesResponse)
def get_cases(merchant_id: str, merchant_name: str | None = None) -> CasesResponse:
    """Return Salesforce support cases for a merchant via TAM queues."""
    cases: list[SupportCase] = []

    resolved_name = merchant_name

    if not resolved_name:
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
            if name_rows:
                resolved_name = name_rows[0].get("TRADING_NAME")
        except Exception:
            logger.exception("Failed to look up merchant name from D_MERCHANT")

    if not resolved_name:
        return CasesResponse(cases=[], open_cases_count=0, days_since_contact=None)

    try:
        rows = execute_query(
            f"""
            SELECT c.CASE_NUMBER, c.STATUS, c.PRIORITY, c.PRODUCT_TAG,
                   c.WBY_CONTACT_DRIVER_CATEGORY AS CATEGORY,
                   c.CREATED_DATE_UTC, c.LAST_MODIFIED_DATE_UTC,
                   c.LAST_ASSIGNED_QUEUE_NAME AS QUEUE,
                   a.NAME AS ACCOUNT_NAME
            FROM SUPPORT_DE.CRM.SQUARE_SALESFORCE_CASE c
            JOIN SUPPORT_DE.CRM.SQUARE_SALESFORCE_ACCOUNT a
              ON a.ID = c.ACCOUNT_ID
            WHERE a.NAME ILIKE '%%' || %(merchant_name)s || '%%'
              AND c.LAST_ASSIGNED_QUEUE_NAME IN ({TAM_QUEUES})
              AND c.IS_DELETED = FALSE
              AND c._FIVETRAN_DELETED = FALSE
            ORDER BY c.CREATED_DATE_UTC DESC
            """,
            {"merchant_name": resolved_name},
        )

        for row in rows:
            cases.append(
                SupportCase(
                    case_number=row.get("CASE_NUMBER"),
                    subject=row.get("PRODUCT_TAG"),
                    category=row.get("CATEGORY"),
                    priority=row.get("PRIORITY"),
                    status=row.get("STATUS"),
                    created_date=row.get("CREATED_DATE_UTC"),
                    last_modified_date=row.get("LAST_MODIFIED_DATE_UTC"),
                    queue=row.get("QUEUE"),
                    account_name=row.get("ACCOUNT_NAME"),
                    source="afterpay",
                )
            )
    except Exception:
        logger.exception("Failed to query TAM support cases")

    open_cases_count = sum(
        1
        for c in cases
        if c.status and c.status.lower() not in ("closed", "resolved")
    )

    days_since_contact: int | None = None
    if cases:
        latest = max(
            (c.last_modified_date or c.created_date for c in cases if c.last_modified_date or c.created_date),
            default=None,
        )
        if latest:
            if latest.tzinfo is None:
                latest = latest.replace(tzinfo=timezone.utc)
            days_since_contact = (datetime.now(timezone.utc) - latest).days

    return CasesResponse(
        cases=cases,
        open_cases_count=open_cases_count,
        days_since_contact=days_since_contact,
    )
