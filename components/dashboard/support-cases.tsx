"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { SupportCase } from "@/lib/mock-data"
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts"

interface SupportCasesProps {
  cases: SupportCase[]
}

const priorityColors = {
  High: "bg-red-100 text-red-800",
  Medium: "bg-yellow-100 text-yellow-800",
  Low: "bg-green-100 text-green-800",
}

const statusColors = {
  Open: "bg-blue-100 text-blue-800",
  "In Progress": "bg-purple-100 text-purple-800",
  Closed: "bg-gray-100 text-gray-800",
}

const CHART_COLORS = ["#3b82f6", "#8b5cf6", "#f59e0b", "#ef4444", "#10b981"]

export function SupportCases({ cases }: SupportCasesProps) {
  const openCases = cases.filter((c) => c.status === "Open" || c.status === "In Progress")
  const closedCases = cases.filter((c) => c.status === "Closed")

  const categoryData = cases.reduce<Record<string, number>>((acc, c) => {
    acc[c.category] = (acc[c.category] || 0) + 1
    return acc
  }, {})
  const pieData = Object.entries(categoryData).map(([name, value]) => ({ name, value }))

  const renderTable = (filteredCases: SupportCase[]) => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Case Number</TableHead>
          <TableHead>Subject</TableHead>
          <TableHead>Category</TableHead>
          <TableHead>Priority</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Created</TableHead>
          <TableHead>Updated</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {filteredCases.map((c) => (
          <TableRow key={c.id}>
            <TableCell className="font-medium">{c.id}</TableCell>
            <TableCell>{c.subject}</TableCell>
            <TableCell>{c.category}</TableCell>
            <TableCell>
              <Badge className={priorityColors[c.priority]} variant="outline">
                {c.priority}
              </Badge>
            </TableCell>
            <TableCell>
              <Badge className={statusColors[c.status]} variant="outline">
                {c.status}
              </Badge>
            </TableCell>
            <TableCell>{c.createdDate}</TableCell>
            <TableCell>{c.lastUpdated}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle>Support Cases</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Tabs defaultValue="open">
              <TabsList>
                <TabsTrigger value="open">Open Cases ({openCases.length})</TabsTrigger>
                <TabsTrigger value="closed">Recently Closed ({closedCases.length})</TabsTrigger>
                <TabsTrigger value="all">All Cases ({cases.length})</TabsTrigger>
              </TabsList>
              <TabsContent value="open">{renderTable(openCases)}</TabsContent>
              <TabsContent value="closed">{renderTable(closedCases)}</TabsContent>
              <TabsContent value="all">{renderTable(cases)}</TabsContent>
            </Tabs>
          </div>
          <div>
            <h4 className="text-sm font-medium mb-2 text-center">Cases by Category</h4>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" outerRadius={80} dataKey="value" label>
                  {pieData.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
