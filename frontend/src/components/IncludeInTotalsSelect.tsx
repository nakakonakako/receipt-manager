import React from 'react'

interface IncludeInTotalsSelectProps {
  /** false は集計に入れない。それ以外（null）は入れる。決まりは docs/spec-spending-totals.md */
  value: boolean | null | undefined
  onChange: (value: false | null) => void
}

/** 支出の集計に入れるかを1件ずつ選ぶ欄 */
export const IncludeInTotalsSelect: React.FC<IncludeInTotalsSelectProps> = ({ value, onChange }) => (
  <select
    value={value === false ? 'exclude' : 'include'}
    onChange={(e) => onChange(e.target.value === 'exclude' ? false : null)}
    className="rm-field h-11 w-full px-2 sm:h-10 sm:px-3"
  >
    <option value="include">入れる</option>
    <option value="exclude">入れない</option>
  </select>
)
