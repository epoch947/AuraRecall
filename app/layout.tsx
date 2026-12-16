import type { Metadata } from 'next'
import { ClerkProvider } from '@clerk/nextjs'
import './globals.css'
import AuthControls from '@/features/identity/components/AuthControls'
import JournalIdentityScope from '@/features/identity/components/JournalIdentityScope'
import UpgradeSheet from '@/features/billing/components/UpgradeSheet'
import ThemeApplier from '@/features/sanctuary/components/ThemeApplier'

export const metadata: Metadata = {
  title: 'AuraRecall',
  description: 'A private, AI-assisted journaling ritual. A moment of clarity, every day.',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="washi-layer bg-oatmeal text-charcoal">
        <ClerkProvider>
          <JournalIdentityScope />
          <AuthControls />
          <ThemeApplier />
          {children}
          <UpgradeSheet />
        </ClerkProvider>
      </body>
    </html>
  )
}
