"use client"

import { useState } from "react"
import { Sparkles, Send } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import type { AIRecommendation } from "@/lib/mock-data"

interface AIRecommendationsProps {
  recommendations: AIRecommendation[]
}

const priorityColors = {
  High: "bg-red-100 text-red-800 border-red-200",
  Medium: "bg-yellow-100 text-yellow-800 border-yellow-200",
  Low: "bg-green-100 text-green-800 border-green-200",
}

export function AIRecommendations({ recommendations }: AIRecommendationsProps) {
  const [question, setQuestion] = useState("")

  return (
    <Card className="border-l-4 border-l-indigo-500">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-indigo-500" />
          AI Insights & Recommendations
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {recommendations.map((rec, i) => (
          <div key={i} className="flex gap-3">
            <Badge className={priorityColors[rec.priority]} variant="outline">
              {rec.priority}
            </Badge>
            <div>
              <p className="font-semibold">{rec.title}</p>
              <p className="text-sm text-muted-foreground">{rec.description}</p>
            </div>
          </div>
        ))}

        <div className="flex gap-2 pt-4 border-t">
          <Input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a question about this merchant..."
            className="flex-1"
          />
          <Button size="icon" variant="outline">
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
