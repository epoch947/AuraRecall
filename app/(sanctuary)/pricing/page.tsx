import type { Metadata } from 'next'
import PricingPage from '@/features/billing/components/PricingPage'

export const metadata: Metadata = {
  title: 'Aura+ · AuraRecall',
  description: 'Writing is always free. Aura+ opens the deeper rooms of your journal.',
}

export default function Page() {
  return <PricingPage />
}
