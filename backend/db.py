import logging

import snowflake.connector

logger = logging.getLogger(__name__)


def get_snowflake_connection() -> snowflake.connector.SnowflakeConnection:
    """Create and return a Snowflake connection."""
    return snowflake.connector.connect(
        account="SQUAREINC-SQUARE",
        user="danielt@squareup.com",
        warehouse="ADHOC__MEDIUM",
        authenticator="externalbrowser",
    )


def execute_query(query: str, params: dict | None = None) -> list[dict]:
    """Execute a Snowflake query and return results as a list of dicts."""
    logger.info("Executing query: %s with params: %s", query[:120], params)
    conn = get_snowflake_connection()
    try:
        cursor = conn.cursor(snowflake.connector.DictCursor)
        cursor.execute(query, params or {})
        results = cursor.fetchall()
        logger.info("Query returned %d rows", len(results))
        return results
    except Exception:
        logger.exception("Snowflake query failed")
        raise
    finally:
        conn.close()
