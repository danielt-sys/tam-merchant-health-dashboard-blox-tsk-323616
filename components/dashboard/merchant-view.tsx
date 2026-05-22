"use client"

import { useState, useEffect } from "react"
import { ArrowLeft, RefreshCw, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { HealthGauge } from "./health-gauge"
import { StatCard } from "./stat-card"
import { ProductHealthCard } from "./product-health-card"
import { AIRecommendations } from "./ai-recommendations"
import { SupportCases } from "./support-cases"
import { HealthBreakdown } from "./health-breakdown"
import { FeatureAdoption } from "./feature-adoption"
import type { Merchant, ProductData, SupportCase as SupportCaseType } from "@/lib/mock-data"
import {
  getMerchantMetrics,
  getMerchantErrors,
  getMerchantCases,
  getMerchantHealthScore,
  ApiError,
  type MerchantMetricsResult,
  type CasesResult,
} from "@/lib/api"

interface MerchantViewProps {
  merchant: Merchant
  onBack: () => void
}

function SectionSkeleton({ title }: { title: string }) {
  return (
    <div className="rounded-lg border p-6 space-y-3">
      <p className="text-sm font-medium text-muted-foreground">{title}</p>
      <Skeleton className="h-40 w-full" />
    </div>
  )
}

function SectionError({ title, message }: { title: string; message: string }) {
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 p-6">
      <div className="flex items-center gap-2 text-red-800">
        <AlertCircle className="h-4 w-4" />
        <p className="font-medium">{title}</p>
      </div>
      <p className="text-sm text-red-700 mt-1">{message}</p>
    </div>
  )
}

export function MerchantView({ merchant, onBack }: MerchantViewProps) {
  const [lastRefreshed, setLastRefreshed] = useState(new Date().toLocaleTimeString())
  const [isRefreshing, setIsRefreshing] = useState(false)

  const [metrics, setMetrics] = useState<MerchantMetricsResult | null>(null)
  const [metricsError, setMetricsError] = useState<string | null>(null)
  const [metricsLoading, setMetricsLoading] = useState(true)

  const [cases, setCases] = useState<SupportCaseType[] | null>(null)
  const [casesResult, setCasesResult] = useState<CasesResult | null>(null)
  const [casesError, setCasesError] = useState<string | null>(null)
  const [casesLoading, setCasesLoading] = useState(true)

  const [healthScore, setHealthScore] = useState<{
    score: number
    product: string
    factors: { name: string; weight: number; raw_value: number | null; normalized_score: number; weighted_score: number }[]
  } | null>(null)
  const [healthError, setHealthError] = useState<string | null>(null)
  const [healthLoading, setHealthLoading] = useState(true)

  const fetchAllData = async () => {
    const id = merchant.id

    setMetricsLoading(true)
    setMetricsError(null)
    Promise.all([getMerchantMetrics(id), getMerchantErrors(id)])
      .then(([metricsData, errorsData]) => {
        const errorCodes = errorsData.errors || []
        if (metricsData.cashAppPay) {
          metricsData.cashAppPay.errorCodes = errorCodes
        } else if (metricsData.afterpay) {
          metricsData.afterpay.errorCodes = errorCodes
        }
        setMetrics(metricsData)
      })
      .catch((e) => setMetricsError(e instanceof ApiError ? e.message : "Failed to load metrics"))
      .finally(() => setMetricsLoading(false))

    setCasesLoading(true)
    setCasesError(null)
    getMerchantCases(id)
      .then((result) => {
        setCasesResult(result)
        setCases(result.cases)
      })
      .catch((e) => setCasesError(e instanceof ApiError ? e.message : "Failed to load cases"))
      .finally(() => setCasesLoading(false))

    setHealthLoading(true)
    setHealthError(null)
    const product = merchant.hasAfterpay ? "afterpay" : "cash_app_pay"
    getMerchantHealthScore(id, product)
      .then(setHealthScore)
      .catch((e) => setHealthError(e instanceof ApiError ? e.message : "Failed to load health score"))
      .finally(() => setHealthLoading(false))
  }

  useEffect(() => {
    fetchAllData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [merchant.id])

  const handleRefresh = async () => {
    setIsRefreshing(true)
    await fetchAllData()
    setLastRefreshed(new Date().toLocaleTimeString())
    setIsRefreshing(false)
  }

  const displayGPV = metrics?.combinedGPV ?? merchant.combinedGPV
  const displayASR = metrics?.combinedASR ?? merchant.combinedASR
  const displayErrorRate = metrics?.combinedErrorRate ?? merchant.combinedErrorRate
  const displayDisputeRate = metrics?.combinedDisputeRate ?? merchant.combinedDisputeRate
  const displayOpenCases = casesResult?.openCasesCount ?? merchant.openSupportCases
  const displayDaysSinceContact = casesResult?.daysSinceContact ?? merchant.daysSinceLastContact
  const displayHealthScore = healthScore?.score ?? merchant.combinedHealthScore

  return (
    <div className="min-h-screen">
      {/* Sticky top bar */}
      <div className="sticky top-0 z-10 bg-background border-b px-6 py-3 flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={onBack}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex items-center gap-3 flex-1">
          <h1 className="text-xl font-bold">{merchant.name}</h1>
          <span className="text-sm text-muted-foreground">({merchant.id})</span>
          {merchant.hasCashAppPay && (
            <Badge className="bg-green-100 text-green-800 border-green-200" variant="outline">
              Cash App Pay
            </Badge>
          )}
          {merchant.hasAfterpay && (
            <Badge className="bg-blue-100 text-blue-800 border-blue-200" variant="outline">
              Afterpay
            </Badge>
          )}
        </div>
        <div className="relative">
          <HealthGauge score={displayHealthScore} size="sm" label="Health Score" />
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleRefresh} disabled={isRefreshing}>
            <RefreshCw className={`h-4 w-4 mr-1 ${isRefreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <span className="text-xs text-muted-foreground">Last Refreshed: {lastRefreshed}</span>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Section 1: Stat cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <StatCard label="Combined GPV" value={displayGPV} />
          <StatCard label="ASR" value={displayASR > 0 ? `${displayASR}%` : "N/A"} />
          <StatCard label="Error Rate" value={displayErrorRate > 0 ? `${displayErrorRate}%` : "N/A"} />
          <StatCard label="Dispute Rate" value={displayDisputeRate > 0 ? `${displayDisputeRate}%` : "N/A"} />
          <StatCard label="Open Cases" value={displayOpenCases} />
          <StatCard label="Days Since Contact" value={displayDaysSinceContact ?? "N/A"} />
        </div>

        {/* Section 2: Product health cards */}
        {metricsLoading ? (
          <div className={`grid ${merchant.hasCashAppPay && merchant.hasAfterpay ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1"} gap-6`}>
            {merchant.hasCashAppPay && <SectionSkeleton title="Loading Cash App Pay..." />}
            {merchant.hasAfterpay && <SectionSkeleton title="Loading Afterpay..." />}
          </div>
        ) : metricsError ? (
          <SectionError title="Product Metrics" message={metricsError} />
        ) : metrics ? (
          <div
            className={`grid ${
              metrics.cashAppPay && metrics.afterpay ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1"
            } gap-6`}
          >
            {metrics.cashAppPay && <ProductHealthCard product="cashAppPay" data={metrics.cashAppPay} />}
            {metrics.afterpay && <ProductHealthCard product="afterpay" data={metrics.afterpay} />}
          </div>
        ) : null}

        {/* Section 3: AI Recommendations */}
        {merchant.aiRecommendations.length > 0 ? (
          <AIRecommendations recommendations={merchant.aiRecommendations} />
        ) : null}

        {/* Section 4: Support Cases */}
        {casesLoading ? (
          <SectionSkeleton title="Loading Support Cases..." />
        ) : casesError ? (
          <SectionError title="Support Cases" message={casesError} />
        ) : cases ? (
          <SupportCases cases={cases} />
        ) : null}

        {/* Section 5: Health Breakdown */}
        <HealthBreakdown merchant={merchant} />

        {/* Section 6: Feature Adoption */}
        <FeatureAdoption merchantId={merchant.id} hasCashAppPay={merchant.hasCashAppPay} hasAfterpay={merchant.hasAfterpay} />
      </div>
    </div>
  )
}
