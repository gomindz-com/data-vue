"use client"

import { useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

// No retries: a SQL error gives the same answer the second time
function QueryProvider({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: 0 } } })
  )
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

export { QueryProvider }
