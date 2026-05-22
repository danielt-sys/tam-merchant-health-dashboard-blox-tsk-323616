"use client"

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { Merchant } from "@/lib/mock-data"
import { getHealthScoreBreakdown } from "@/lib/mock-data"

interface HealthBreakdownProps {
  merchant: Merchant
}

function parseNumeric(value: string): number | null {
  const match = value.match(/-?[\d.]+/)
  return match ? parseFloat(match[0]) : null
}

function getImpact(
  current: string,
  peerBenchmark: string,
  lowerIsBetter: boolean
): "helping" | "hurting" {
  // Special case for Risk Grade (qualitative)
  const riskOrder: Record<string, number> = { low: 1, medium: 2, high: 3 }
  const currentLower = current.toLowerCase()
  const peerLower = peerBenchmark.toLowerCase()
  if (riskOrder[currentLower] !== undefined && riskOrder[peerLower] !== undefined) {
    const diff = riskOrder[currentLower] - riskOrder[peerLower]
    return lowerIsBetter ? (diff <= 0 ? "helping" : "hurting") : (diff >= 0 ? "helping" : "hurting")
  }

  const currentNum = parseNumeric(current)
  const peerNum = parseNumeric(peerBenchmark)
  if (currentNum === null || peerNum === null) return "helping"

  if (lowerIsBetter) {
    return currentNum <= peerNum ? "helping" : "hurting"
  }
  return currentNum >= peerNum ? "helping" : "hurting"
}

export function HealthBreakdown({ merchant }: HealthBreakdownProps) {
  const { factors } = getHealthScoreBreakdown(merchant)

  // Data for the stacked horizontal bar
  const barData = [
    factors.reduce(
      (acc, factor) => {
        acc[factor.name] = factor.weight
        return acc
      },
      {} as Record<string, number>
    ),
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle>Health Score Breakdown</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Horizontal stacked bar */}
        <div>
          <ResponsiveContainer width="100%" height={48}>
            <BarChart data={barData} layout="vertical" margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
              <XAxis type="number" hide domain={[0, 100]} />
              <YAxis type="category" hide dataKey={() => ""} />
              <Tooltip
                formatter={(value: number, name: string) => [`${value}%`, name]}
                contentStyle={{ fontSize: "12px" }}
              />
              {factors.map((factor) => (
                <Bar key={factor.name} dataKey={factor.name} stackId="weights" fill={factor.color} radius={0}>
                  <Cell fill={factor.color} />
                </Bar>
              ))}
            </BarChart>
          </ResponsiveContainer>
          <div className="flex flex-wrap gap-3 mt-2">
            {factors.map((factor) => (
              <div key={factor.name} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="inline-block w-3 h-3 rounded-sm" style={{ backgroundColor: factor.color }} />
                {factor.name} ({factor.weight}%)
              </div>
            ))}
          </div>
        </div>

        {/* Factor table */}
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Factor</TableHead>
                <TableHead className="text-right">Weight</TableHead>
                <TableHead className="text-right">Current</TableHead>
                <TableHead className="text-right">Peer Benchmark</TableHead>
                <TableHead className="text-right">Impact</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {factors.map((factor) => {
                const impact = getImpact(factor.current, factor.peerBenchmark, factor.lowerIsBetter)
                return (
                  <TableRow key={factor.name} className="hover:bg-muted/50">
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-block w-2.5 h-2.5 rounded-sm flex-shrink-0"
                          style={{ backgroundColor: factor.color }}
                        />
                        {factor.name}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">{factor.weight}%</TableCell>
                    <TableCell className="text-right font-mono">{factor.current}</TableCell>
                    <TableCell className="text-right font-mono text-muted-foreground">
                      {factor.peerBenchmark}
                    </TableCell>
                    <TableCell className="text-right">
                      {impact === "helping" ? (
                        <Badge className="bg-green-100 text-green-800 border-green-200 hover:bg-green-100">
                          ↑ Helping
                        </Badge>
                      ) : (
                        <Badge variant="destructive">↓ Hurting</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}
