import type { Metadata } from 'next'
import EchoBook from '@/features/sanctuary/components/EchoBook'

export const metadata: Metadata = { title: 'Echo Book · AuraRecall' }

export default function Page() {
  return <EchoBook />
}
