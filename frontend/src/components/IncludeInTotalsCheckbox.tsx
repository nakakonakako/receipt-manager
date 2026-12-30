import React from 'react'

interface IncludeInTotalsCheckboxProps {
  /** false は集計に入れない。それ以外（null）は入れる。決まりは docs/spec-spending-totals.md */
  value: boolean | null | undefined
  onChange: (value: false | null) => void
}

/** 支出の集計に入れるかを1件ずつ選ぶ欄。隣の入力欄と見出し・高さをそろえる */
export const IncludeInTotalsCheckbox: React.FC<IncludeInTotalsCheckboxProps> = ({ value, onChange }) => (
  <label className="shrink-0 cursor-pointer">
    <span className="mb-1 block text-sm font-semibold text-[var(--rm-text-secondary)]">集計</span>
    <span className="flex h-11 items-center justify-center sm:h-10">
      <input
        type="checkbox"
        aria-label="集計に入れる"
        checked={value !== false}
        onChange={(e) => onChange(e.target.checked ? null : false)}
        className="h-5 w-5 cursor-pointer accent-[var(--rm-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
      />
    </span>
  </label>
)
