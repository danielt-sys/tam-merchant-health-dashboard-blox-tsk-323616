"use client"

import { useState } from "react"
import { type Merchant } from "@/lib/mock-data"
import { searchMerchant, ApiError } from "@/lib/api"
import { SearchView } from "@/components/dashboard/search-view"
import { LoadingSkeleton } from "@/components/dashboard/loading-skeleton"
import { MerchantView } from "@/components/dashboard/merchant-view"

export default function Home() {
  const [currentMerchant, setCurrentMerchant] = useState<Merchant | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSearch = async (query: string) => {
    setIsLoading(true)
    setError(null)
    try {
      const merchant = await searchMerchant(query)
      setCurrentMerchant(merchant)
    } catch (e) {
      if (e instanceof ApiError) {
        setError(e.message)
      } else {
        setError("An unexpected error occurred")
      }
    } finally {
      setIsLoading(false)
    }
  }

  const handleBack = () => {
    setCurrentMerchant(null)
    setError(null)
  }

  if (isLoading) {
    return <LoadingSkeleton />
  }

  if (currentMerchant) {
    return <MerchantView merchant={currentMerchant} onBack={handleBack} />
  }

  return <SearchView onSearch={handleSearch} error={error} />
}
