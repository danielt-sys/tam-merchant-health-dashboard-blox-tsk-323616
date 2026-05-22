import { Card, CardContent } from "@/components/ui/card"
import { TrendingUp, TrendingDown } from "lucide-react"

interface StatCardProps {
  label: string
  value: string | number
  trend?: number
  trendDirection?: "up" | "down"
}

export function StatCard({ label, value, trend, trendDirection }: StatCardProps) {
  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-2xl font-bold mt-1">{value}</p>
        {trend !== undefined && trendDirection && (
          <div
            className={`flex items-center gap-1 mt-1 text-sm ${
              trendDirection === "up" ? "text-green-600" : "text-red-600"
            }`}
          >
            {trendDirection === "up" ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
            <span>{trend > 0 ? "+" : ""}{trend}%</span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
