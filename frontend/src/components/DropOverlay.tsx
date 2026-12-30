import { FileDown } from 'lucide-react'

/** ファイルを重ねている間、置き場所の上に出す案内。親は `relative` にする */
export const DropOverlay: React.FC<{ label: string }> = ({ label }) => (
  <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center gap-2 bg-[var(--rm-primary-subtle)] text-base font-bold text-[var(--rm-primary)]">
    <FileDown aria-hidden="true" className="h-5 w-5" />
    {label}
  </div>
)
