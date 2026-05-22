import type { Merchant, ProductData, SupportCase, AIRecommendation } from "./mock-data"

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = "ApiError"
    this.status = status
  }
}

async function apiFetch<T>(path: string): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${API_BASE}${path}`)
  } catch {
    throw new ApiError(
      "Backend not connected. Start the backend with: cd backend && uvicorn main:app --reload",
      0,
    )
  }
  if (!res.ok) {
    if (res.status === 404) {
      throw new ApiError("Merchant not found", 404)
    }
    throw new ApiError(`API error: ${res.status}`, res.status)
  }
  return res.json()
}

// --- Backend response types (matching FastAPI schemas) ---

interface MerchantProfileResponse {
  merchant_id: string
  merchant_name: string | null
  status: string | null
  vertical: string | null
  created_at: string | null
  has_cap: boolean
  has_ap: boolean
  cap_merchant_token: string | null
  ap_merchant_id: string | null
  merchant_segment: string | null
  mcc: string | null
  merchant_category: string | null
}

interface ASRDataPoint {
  report_date: string
  asr: number | null
  gpv: number | null
  total_transactions: number | null
  successful_transactions: number | null
}

interface MetricsResponse {
  asr_data: ASRDataPoint[]
  gpv_total: number | null
  asr_overall: number | null
  error_rate: number | null
  dispute_rate: number | null
  ap_asr_data: ASRDataPoint[]
  ap_gpv_total: number | null
  ap_asr_overall: number | null
  ap_error_rate: number | null
  ap_dispute_rate: number | null
}

interface ErrorEntry {
  error_reason: string | null
  failure_reason: string | null
  detailed_failure_reason: string | null
  count: number
}

interface ErrorsResponse {
  errors: ErrorEntry[]
}

interface BackendSupportCase {
  case_number: string | null
  subject: string | null
  category: string | null
  priority: string | null
  status: string | null
  created_date: string | null
  last_modified_date: string | null
  routing_category: string | null
  selected_category: string | null
  queue: string | null
  account_name: string | null
  source: string
}

interface CasesResponse {
  cases: BackendSupportCase[]
  open_cases_count: number
  days_since_contact: number | null
}

interface FeaturesResponse {
  ap_features: Record<string, unknown> | null
  ap_channels: Record<string, unknown>[]
  cap_features: Record<string, unknown> | null
}

interface HealthFactor {
  name: string
  weight: number
  raw_value: number | null
  normalized_score: number
  weighted_score: number
}

interface HealthScoreResponse {
  score: number
  product: string
  factors: HealthFactor[]
}

// --- API functions ---

export async function searchMerchant(merchantId: string): Promise<Merchant> {
  const data = await apiFetch<MerchantProfileResponse>(`/api/merchant/${encodeURIComponent(merchantId)}`)
  return mapMerchantResponse(data)
}

export interface MerchantMetricsResult {
  cashAppPay?: ProductData
  afterpay?: ProductData
  combinedGPV: string
  combinedASR: number
  combinedErrorRate: number
  combinedDisputeRate: number
}

function buildProductData(asrRows: ASRDataPoint[]): ProductData {
  const asrData = asrRows.map((d) => ({
    date: d.report_date,
    rate: d.asr ?? 0,
    peerAvg: 0,
  }))
  const gpvData = asrRows
    .filter((d) => d.gpv != null)
    .map((d) => ({
      month: d.report_date,
      gpv: d.gpv ?? 0,
    }))
  return { healthScore: 0, asrData, gpvData, errorCodes: [], disputeData: [] }
}

function formatGPV(amount: number): string {
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(1)}M`
  if (amount >= 1_000) return `$${(amount / 1_000).toFixed(1)}K`
  return `$${amount.toFixed(0)}`
}

export async function getMerchantMetrics(merchantId: string): Promise<MerchantMetricsResult> {
  const data = await apiFetch<MetricsResponse>(`/api/merchant/${encodeURIComponent(merchantId)}/metrics`)

  const result: MerchantMetricsResult = {
    combinedGPV: "N/A",
    combinedASR: 0,
    combinedErrorRate: 0,
    combinedDisputeRate: 0,
  }

  if (data.asr_data && data.asr_data.length > 0) {
    result.cashAppPay = buildProductData(data.asr_data)
  }

  if (data.ap_asr_data && data.ap_asr_data.length > 0) {
    result.afterpay = buildProductData(data.ap_asr_data)
  }

  const totalGPV = (data.gpv_total ?? 0) + (data.ap_gpv_total ?? 0)
  result.combinedGPV = totalGPV > 0 ? formatGPV(totalGPV) : "N/A"

  const asrValues = [data.asr_overall, data.ap_asr_overall].filter((v): v is number => v != null)
  result.combinedASR = asrValues.length > 0
    ? Math.round(asrValues.reduce((a, b) => a + b, 0) / asrValues.length * 10) / 10
    : 0

  const errorValues = [data.error_rate, data.ap_error_rate].filter((v): v is number => v != null)
  result.combinedErrorRate = errorValues.length > 0
    ? Math.round(errorValues.reduce((a, b) => a + b, 0) / errorValues.length * 100) / 100
    : 0

  const disputeValues = [data.dispute_rate, data.ap_dispute_rate].filter((v): v is number => v != null)
  result.combinedDisputeRate = disputeValues.length > 0
    ? Math.round(disputeValues.reduce((a, b) => a + b, 0) / disputeValues.length * 100) / 100
    : 0

  return result
}

export async function getMerchantErrors(merchantId: string): Promise<{ errors: { code: string; count: number }[] }> {
  const data = await apiFetch<ErrorsResponse>(`/api/merchant/${encodeURIComponent(merchantId)}/errors`)
  return {
    errors: data.errors.map((e) => ({
      code: e.error_reason || e.failure_reason || "Unknown",
      count: e.count,
    })),
  }
}

export interface CasesResult {
  cases: SupportCase[]
  openCasesCount: number
  daysSinceContact: number | null
}

export async function getMerchantCases(merchantId: string): Promise<CasesResult> {
  const data = await apiFetch<CasesResponse>(`/api/merchant/${encodeURIComponent(merchantId)}/cases`)
  const cases = data.cases.map((c) => ({
    id: c.case_number || "N/A",
    subject: c.subject || "No subject",
    category: c.category || c.selected_category || "Uncategorized",
    priority: (c.priority as "High" | "Medium" | "Low") || "Medium",
    status: (c.status as "Open" | "In Progress" | "Closed") || "Open",
    createdDate: c.created_date || "",
    lastUpdated: c.last_modified_date || "",
  }))
  return {
    cases,
    openCasesCount: data.open_cases_count,
    daysSinceContact: data.days_since_contact,
  }
}

export async function getMerchantFeatures(merchantId: string): Promise<FeaturesResponse> {
  return apiFetch<FeaturesResponse>(`/api/merchant/${encodeURIComponent(merchantId)}/features`)
}

export async function getMerchantHealthScore(merchantId: string, product?: string): Promise<HealthScoreResponse> {
  const params = product ? `?product=${encodeURIComponent(product)}` : ""
  return apiFetch<HealthScoreResponse>(`/api/merchant/${encodeURIComponent(merchantId)}/health-score${params}`)
}

// --- Mappers ---

function mapMerchantResponse(data: MerchantProfileResponse): Merchant {
  return {
    id: data.merchant_id,
    name: data.merchant_name || "Unknown Merchant",
    hasCashAppPay: data.has_cap,
    hasAfterpay: data.has_ap,
    combinedHealthScore: 0,
    healthTrend: 0,
    combinedGPV: "N/A",
    combinedASR: 0,
    combinedErrorRate: 0,
    combinedDisputeRate: 0,
    openSupportCases: 0,
    daysSinceLastContact: 0,
    supportCases: [],
    aiRecommendations: [],
  }
}
