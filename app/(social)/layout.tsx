import AuraField from '@/features/calm/components/AuraField'

export default function SocialLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AuraField />
      <main className="relative z-10 min-h-screen">{children}</main>
    </>
  )
}
