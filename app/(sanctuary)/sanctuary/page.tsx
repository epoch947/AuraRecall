import { Suspense } from 'react'
import type { Metadata } from 'next'
import SanctuaryPage from '@/features/sanctuary/components/SanctuaryPage'

export const metadata: Metadata = { title: 'Sanctuary · AuraRecall' }

export default function Page() {
  return (
    <Suspense>
      <SanctuaryPage />
    </Suspense>
  )
}
