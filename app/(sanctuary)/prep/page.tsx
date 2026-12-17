import type { Metadata } from 'next'
import SessionPrep from '@/features/sanctuary/components/SessionPrep'

export const metadata: Metadata = { title: 'Session Prep · AuraRecall' }

export default function Page() {
  return <SessionPrep />
}
