"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { HealthGauge } from "./health-gauge"
import type { ProductData } from "@/lib/mock-data"
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts"

interface ProductHealthCardProps {
  product: "cashAppPay" | "afterpay"
  data: ProductData
}

export function ProductHealthCard({ product, data }: ProductHealthCardProps) {
  const isCap = product === "cashAppPay"
  const brandColor = isCap ? "#00D632" : "#3B82F6"
  const brandName = isCap ? "Cash App Pay" : "Afterpay"
  const brandBg = isCap ? "bg-green-500" : "bg-blue-500"

  const asrSample = data.asrData.filter((_, i) => i % 7 === 0)

  return (
    <Card className="overflow-hidden">
      <div className={`${brandBg} px-6 py-3 flex items-center justify-between`}>
        <h3 className="text-white font-semibold text-lg">{brandName}</h3>
        <div className="relative">
          <HealthGauge score={data.healthScore} size="sm" />
        </div>
      </div>
      <CardContent className="p-6 space-y-6">
        {/* ASR Trend */}
        <div>
          <h4 className="text-sm font-medium mb-2">Approval Success Rate (ASR) Trend</h4>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={asrSample}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(v) => v.slice(5)} />
              <YAxis domain={[85, 100]} tick={{ fontSize: 10 }} />
              <Tooltip />
              <Area type="monotone" dataKey="rate" stroke={brandColor} fill={brandColor} fillOpacity={0.1} name="ASR" />
              <Area
                type="monotone"
                dataKey="peerAvg"
                stroke="#9ca3af"
                strokeDasharray="5 5"
                fill="none"
                name="Peer Avg"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* GPV Trend */}
        <div>
          <h4 className="text-sm font-medium mb-2">Gross Payment Volume (GPV)</h4>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={data.gpvData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `$${(v / 1000000).toFixed(1)}M`} />
              <Tooltip formatter={(value: number) => [`$${(value / 1000000).toFixed(2)}M`, "GPV"]} />
              <Bar dataKey="gpv" fill={brandColor} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Error Codes */}
        <div>
          <h4 className="text-sm font-medium mb-2">Top 5 Error Codes</h4>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={data.errorCodes} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" tick={{ fontSize: 10 }} />
              <YAxis dataKey="code" type="category" width={140} tick={{ fontSize: 9 }} />
              <Tooltip />
              <Bar dataKey="count" fill={brandColor} radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Dispute Rate */}
        <div>
          <h4 className="text-sm font-medium mb-2">Dispute Rate</h4>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={data.disputeData.filter((_, i) => i % 7 === 0)}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(v) => v.slice(5)} />
              <YAxis domain={[0, 1.5]} tick={{ fontSize: 10 }} />
              <Tooltip />
              <ReferenceLine y={1.0} stroke="#ef4444" strokeDasharray="5 5" label="TMF Threshold" />
              <Area
                type="monotone"
                dataKey="rate"
                stroke={brandColor}
                fill={brandColor}
                fillOpacity={0.1}
                name="Dispute Rate"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}
