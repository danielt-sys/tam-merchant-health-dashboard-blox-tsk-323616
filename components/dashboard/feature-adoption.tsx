"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Lightbulb, CheckCircle2, XCircle, AlertCircle } from "lucide-react"
import { getMerchantFeatures, type ApiError } from "@/lib/api"

interface Feature {
  name: string
  description: string
  enabled: boolean
}

interface Opportunity {
  feature: string
  impact: string
}

const AP_FEATURE_MAP: { key: string; name: string; description: string }[] = [
  { key: "CHANNEL_ENABLED_ONLINE", name: "Online Channel", description: "Afterpay as an online payment option" },
  { key: "CHANNEL_ENABLED_INSTORE", name: "In-Store Channel", description: "Afterpay for physical retail locations" },
  { key: "CROSS_BORDER_ENABLED_ONLINE", name: "Cross-Border", description: "International transactions support" },
  { key: "RECURRING_PAYMENTS_ENABLED", name: "Recurring Payments", description: "Subscription and recurring billing support" },
  { key: "CHARGE_AT_SHIP", name: "Charge at Ship", description: "Charge customer when order ships" },
]

function getApOpportunities(features: Feature[]): Opportunity[] {
  const opps: Opportunity[] = []
  const disabled = new Set(features.filter((f) => !f.enabled).map((f) => f.name))
  if (disabled.has("In-Store Channel"))
    opps.push({ feature: "In-Store Channel", impact: "In-store merchants see 40% increase in repeat purchases" })
  if (disabled.has("Recurring Payments"))
    opps.push({ feature: "Recurring Payments", impact: "Subscription revenue grows 25% MoM for enabled merchants" })
  if (disabled.has("Cross-Border"))
    opps.push({ feature: "Cross-Border", impact: "Cross-border enables access to international customer base" })
  return opps
}

interface FeatureColumnProps {
  title: string
  brandBg: string
  features: Feature[]
  opportunities: Opportunity[]
}

function FeatureColumn({ title, brandBg, features, opportunities }: FeatureColumnProps) {
  const enabledCount = features.filter((f) => f.enabled).length
  const pct = features.length > 0 ? Math.round((enabledCount / features.length) * 100) : 0

  return (
    <div className="space-y-4">
      <div className={`${brandBg} px-4 py-2 rounded-t-md`}>
        <h4 className="text-white font-semibold">{title}</h4>
      </div>
      <div className="space-y-3 px-2">
        {features.map((f) => (
          <div key={f.name} className="flex items-start gap-3">
            {f.enabled ? (
              <CheckCircle2 className="h-5 w-5 text-green-500 mt-0.5 shrink-0" />
            ) : (
              <XCircle className="h-5 w-5 text-gray-400 mt-0.5 shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium text-sm">{f.name}</span>
                <Badge
                  variant="outline"
                  className={f.enabled ? "bg-green-50 text-green-700 border-green-200" : "bg-gray-50 text-gray-500 border-gray-200"}
                >
                  {f.enabled ? "Enabled" : "Not Enabled"}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">{f.description}</p>
            </div>
          </div>
        ))}
      </div>

      {opportunities.length > 0 && (
        <div className="mx-2 bg-amber-50 border border-amber-200 rounded-md p-3">
          <div className="flex items-center gap-2 mb-2">
            <Lightbulb className="h-4 w-4 text-amber-600" />
            <span className="text-sm font-semibold text-amber-800">Opportunities</span>
          </div>
          <ul className="space-y-2">
            {opportunities.map((o) => (
              <li key={o.feature} className="text-xs text-amber-700">
                <span className="font-medium">{o.feature}:</span> {o.impact}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="px-2">
        <div className="flex justify-between text-xs text-muted-foreground mb-1">
          <span>{enabledCount} of {features.length} features enabled</span>
          <span>{pct}%</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div
            className={`h-2 rounded-full ${brandBg}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  )
}

interface FeatureAdoptionProps {
  merchantId: string
  hasCashAppPay: boolean
  hasAfterpay: boolean
}

export function FeatureAdoption({ merchantId, hasCashAppPay, hasAfterpay }: FeatureAdoptionProps) {
  const [apFeatures, setApFeatures] = useState<Feature[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setLoading(true)
    setError(null)

    getMerchantFeatures(merchantId)
      .then((data) => {
        if (data.ap_features && hasAfterpay) {
          const features = AP_FEATURE_MAP.map((def) => ({
            name: def.name,
            description: def.description,
            enabled: data.ap_features?.[def.key] === true,
          }))
          setApFeatures(features)
        }
      })
      .catch((e) => {
        const msg = (e as ApiError).message ?? "Failed to load features"
        setError(msg)
      })
      .finally(() => setLoading(false))
  }, [merchantId, hasAfterpay])

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-amber-500" />
            Feature Adoption & Opportunities
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-40 w-full" />
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-amber-500" />
            Feature Adoption & Opportunities
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 text-red-700">
            <AlertCircle className="h-4 w-4" />
            <span className="text-sm">{error}</span>
          </div>
        </CardContent>
      </Card>
    )
  }

  const showAp = hasAfterpay && apFeatures && apFeatures.length > 0

  if (!showAp && !hasCashAppPay) {
    return null
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Lightbulb className="h-5 w-5 text-amber-500" />
          Feature Adoption & Opportunities
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-6">
          {showAp && (
            <FeatureColumn
              title="Afterpay"
              brandBg="bg-blue-500"
              features={apFeatures!}
              opportunities={getApOpportunities(apFeatures!)}
            />
          )}
        </div>
      </CardContent>
    </Card>
  )
}
