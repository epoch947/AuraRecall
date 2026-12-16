import AuraField from '@/features/calm/components/AuraField'

export default function SanctuaryLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AuraField />
      <div className="relative z-10">{children}</div>
    </>
  )
}
