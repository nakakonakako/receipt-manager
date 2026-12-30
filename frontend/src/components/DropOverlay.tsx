import { FileDown } from 'lucide-react'
import type { DropState } from '@/hooks/useFileDrop'

/** ファイルをつかんでいる間、置き場所の上に出す案内。重ねると背景に色が付く。親は `relative` にする */
export const DropOverlay: React.FC<{ state: DropState; label: string }> = ({ state, label }) => (
  <div className="pointer-events-none absolute inset-0 z-10 bg-[var(--rm-surface)] p-2 transition-opacity duration-150 starting:opacity-0">
    <div
      className={`flex h-full items-center justify-center gap-2 rounded-md border-2 border-dashed border-[var(--rm-primary)] text-base font-bold text-[var(--rm-primary)] transition-colors duration-150 ${
        state === 'over' ? 'bg-[var(--rm-primary-subtle)]' : ''
      }`}
    >
      <FileDown aria-hidden="true" className="h-5 w-5" />
      {label}
    </div>
  </div>
)
