import React from 'react'

interface IncludeInTotalsSelectProps {
  /** null は自動。決まりは docs/spec-spending-totals.md */
  value: boolean | null
  onChange: (value: boolean | null) => void
}

/** 支出の集計に数えるかを1件ずつ選ぶ欄 */
export const IncludeInTotalsSelect: React.FC<IncludeInTotalsSelectProps> = ({ value, onChange }) => (
  <select
    value={value === null ? 'auto' : value ? 'include' : 'exclude'}
    onChange={(e) => onChange(e.target.value === 'auto' ? null : e.target.value === 'include')}
    className="rm-field h-11 w-full px-2 sm:h-10 sm:px-3"
  >
    <option value="auto">自動</option>
    <option value="include">必ず数える</option>
    <option value="exclude">数えない</option>
  </select>
)
