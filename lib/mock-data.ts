export interface Merchant {
  id: string
  name: string
  hasCashAppPay: boolean
  hasAfterpay: boolean
  combinedHealthScore: number
  healthTrend: number
  combinedGPV: string
  combinedASR: number
  combinedErrorRate: number
  combinedDisputeRate: number
  openSupportCases: number
  daysSinceLastContact: number
  cashAppPay?: ProductData
  afterpay?: ProductData
  supportCases: SupportCase[]
  aiRecommendations: AIRecommendation[]
}

export interface ProductData {
  healthScore: number
  asrData: { date: string; rate: number; peerAvg: number }[]
  gpvData: { month: string; gpv: number }[]
  errorCodes: { code: string; count: number }[]
  disputeData: { date: string; rate: number }[]
}

export interface SupportCase {
  id: string
  subject: string
  category: string
  priority: "High" | "Medium" | "Low"
  status: "Open" | "In Progress" | "Closed"
  createdDate: string
  lastUpdated: string
}

export interface AIRecommendation {
  priority: "High" | "Medium" | "Low"
  title: string
  description: string
}

export interface HealthScoreFactor {
  name: string
  weight: number
  current: string
  peerBenchmark: string
  /** true if lower values are better (e.g., Error Rate, Dispute Rate, Support Cases) */
  lowerIsBetter: boolean
  color: string
}

export interface HealthScoreBreakdown {
  factors: HealthScoreFactor[]
}

export function getHealthScoreBreakdown(merchant: Merchant): HealthScoreBreakdown {
  return {
    factors: [
      {
        name: "Approval Rate (ASR)",
        weight: 25,
        current: `${merchant.combinedASR}%`,
        peerBenchmark: "94.1%",
        lowerIsBetter: false,
        color: "#3B82F6",
      },
      {
        name: "GPV Trend",
        weight: 20,
        current: "+12% MoM",
        peerBenchmark: "+5% MoM",
        lowerIsBetter: false,
        color: "#22C55E",
      },
      {
        name: "Error Rate",
        weight: 15,
        current: `${merchant.combinedErrorRate}%`,
        peerBenchmark: "3.0%",
        lowerIsBetter: true,
        color: "#F97316",
      },
      {
        name: "Dispute Rate",
        weight: 15,
        current: `${merchant.combinedDisputeRate}%`,
        peerBenchmark: "0.5%",
        lowerIsBetter: true,
        color: "#EF4444",
      },
      {
        name: "Support Cases",
        weight: 10,
        current: `${merchant.openSupportCases} open`,
        peerBenchmark: "4 avg",
        lowerIsBetter: true,
        color: "#A855F7",
      },
      {
        name: "Feature Adoption",
        weight: 10,
        current: "7/12 (58%)",
        peerBenchmark: "6/12 (50%)",
        lowerIsBetter: false,
        color: "#14B8A6",
      },
      {
        name: "Risk Grade",
        weight: 5,
        current: "Low",
        peerBenchmark: "Medium",
        lowerIsBetter: true,
        color: "#6B7280",
      },
    ],
  }
}

function generateASRData(baseRate: number): { date: string; rate: number; peerAvg: number }[] {
  const data: { date: string; rate: number; peerAvg: number }[] = []
  const now = new Date()
  for (let i = 89; i >= 0; i--) {
    const date = new Date(now)
    date.setDate(date.getDate() - i)
    data.push({
      date: date.toISOString().split("T")[0],
      rate: Math.round((baseRate + (Math.random() - 0.5) * 4) * 10) / 10,
      peerAvg: Math.round((baseRate - 2 + (Math.random() - 0.5) * 2) * 10) / 10,
    })
  }
  return data
}

function generateGPVData(baseGPV: number): { month: string; gpv: number }[] {
  const months = ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar"]
  return months.map((month) => ({
    month,
    gpv: Math.round(baseGPV + (Math.random() - 0.3) * baseGPV * 0.3),
  }))
}

function generateDisputeData(): { date: string; rate: number }[] {
  const data: { date: string; rate: number }[] = []
  const now = new Date()
  for (let i = 89; i >= 0; i--) {
    const date = new Date(now)
    date.setDate(date.getDate() - i)
    data.push({
      date: date.toISOString().split("T")[0],
      rate: Math.round((0.3 + Math.random() * 0.5) * 100) / 100,
    })
  }
  return data
}

const mockMerchant: Merchant = {
  id: "MCH-2847591",
  name: "TechStyle Fashion Group",
  hasCashAppPay: true,
  hasAfterpay: true,
  combinedHealthScore: 82,
  healthTrend: 3.2,
  combinedGPV: "$4.2M",
  combinedASR: 94.7,
  combinedErrorRate: 2.1,
  combinedDisputeRate: 0.42,
  openSupportCases: 3,
  daysSinceLastContact: 12,
  cashAppPay: {
    healthScore: 85,
    asrData: generateASRData(95),
    gpvData: generateGPVData(1800000),
    errorCodes: [
      { code: "INSUFFICIENT_FUNDS", count: 342 },
      { code: "CARD_EXPIRED", count: 187 },
      { code: "NETWORK_ERROR", count: 124 },
      { code: "FRAUD_SUSPECTED", count: 89 },
      { code: "INVALID_CARD", count: 56 },
    ],
    disputeData: generateDisputeData(),
  },
  afterpay: {
    healthScore: 78,
    asrData: generateASRData(92),
    gpvData: generateGPVData(1400000),
    errorCodes: [
      { code: "CREDIT_LIMIT_EXCEEDED", count: 278 },
      { code: "IDENTITY_VERIFICATION", count: 195 },
      { code: "PAYMENT_DECLINED", count: 143 },
      { code: "ORDER_LIMIT_REACHED", count: 98 },
      { code: "ACCOUNT_SUSPENDED", count: 41 },
    ],
    disputeData: generateDisputeData(),
  },
  supportCases: [
    {
      id: "CS-10234",
      subject: "High decline rate on weekend transactions",
      category: "Payment Issues",
      priority: "High",
      status: "Open",
      createdDate: "2026-03-15",
      lastUpdated: "2026-03-19",
    },
    {
      id: "CS-10198",
      subject: "Afterpay widget not rendering on mobile",
      category: "Integration",
      priority: "High",
      status: "In Progress",
      createdDate: "2026-03-10",
      lastUpdated: "2026-03-18",
    },
    {
      id: "CS-10187",
      subject: "Request for custom settlement schedule",
      category: "Account Management",
      priority: "Medium",
      status: "Open",
      createdDate: "2026-03-08",
      lastUpdated: "2026-03-17",
    },
    {
      id: "CS-10145",
      subject: "API timeout errors during peak hours",
      category: "Technical",
      priority: "Medium",
      status: "In Progress",
      createdDate: "2026-03-01",
      lastUpdated: "2026-03-16",
    },
    {
      id: "CS-10102",
      subject: "Dispute resolution documentation request",
      category: "Disputes",
      priority: "Low",
      status: "Closed",
      createdDate: "2026-02-25",
      lastUpdated: "2026-03-14",
    },
    {
      id: "CS-10089",
      subject: "Brand customization for checkout flow",
      category: "Integration",
      priority: "Low",
      status: "Closed",
      createdDate: "2026-02-20",
      lastUpdated: "2026-03-10",
    },
  ],
  aiRecommendations: [
    {
      priority: "High",
      title: "Address rising decline rates on Cash App Pay",
      description:
        "Decline rates have increased 8% over the past 2 weeks, primarily due to INSUFFICIENT_FUNDS errors. Recommend enabling smart retry logic and implementing pre-authorization checks to recover an estimated $45K in monthly GPV.",
    },
    {
      priority: "High",
      title: "Enable Afterpay Express Checkout",
      description:
        "Merchant has not enabled Express Checkout. Similar merchants see a 15-22% increase in Afterpay conversion rates after enabling this feature. Estimated impact: +$210K annual GPV.",
    },
    {
      priority: "Medium",
      title: "Schedule quarterly business review",
      description:
        "It has been 12 days since the last TAM contact. The merchant has 3 open support cases and would benefit from a proactive check-in to discuss performance trends and feature adoption.",
    },
    {
      priority: "Low",
      title: "Optimize error handling for NETWORK_ERROR",
      description:
        "124 NETWORK_ERROR occurrences in the last 90 days. Implementing client-side retry with exponential backoff could reduce these by ~60%, improving overall ASR by 0.3-0.5%.",
    },
  ],
}

export function searchMerchant(id: string): Merchant | null {
  if (!id || id.trim() === "") return null
  return {
    ...mockMerchant,
    id: id.toUpperCase().startsWith("MCH-") ? id.toUpperCase() : `MCH-${id.toUpperCase()}`,
  }
}
