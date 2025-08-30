"use client"

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function SetupPage() {
  const router = useRouter()
  
  useEffect(() => {
    // Redirect to home page - setup is disabled
    router.push('/')
  }, [router])

  return (
    <div className="container mx-auto p-6 max-w-2xl">
      <div className="text-center">
        <h1 className="text-2xl font-bold mb-4">Setup Disabled</h1>
        <p className="text-gray-600">This page is no longer available. Redirecting...</p>
      </div>
    </div>
  )
}
