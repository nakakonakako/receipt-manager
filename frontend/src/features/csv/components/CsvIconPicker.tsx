import React from 'react'
import { getPresetIcon, PRESET_ICON_OPTIONS } from '../utils/presetIcons'

interface CsvIconPickerProps {
  value: string
  onChange: (icon: string) => void
}

export const CsvIconPicker: React.FC<CsvIconPickerProps> = ({
  value,
  onChange,
}) => {
  const selectedLabel = getPresetIcon(value).label
  return (
    <div>
      <div
        role="radiogroup"
        aria-label="アイコン"
        className="grid grid-cols-6 sm:grid-cols-8 gap-1.5"
      >
        {PRESET_ICON_OPTIONS.map(({ value: option, label, Icon }) => {
          const isSelected = selectedLabel === label
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={label}
              title={label}
              onClick={() => onChange(option)}
              className={`aspect-square flex items-center justify-center rounded-lg border transition-colors text-[var(--rm-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] ${
                isSelected
                  ? 'bg-[var(--rm-primary-subtle)] border-[var(--rm-primary-border)]'
                  : 'bg-white border-[var(--rm-border-subtle)] hover:bg-[var(--rm-surface-subtle)]'
              }`}
            >
              <Icon aria-hidden="true" className="h-5 w-5" />
            </button>
          )
        })}
      </div>
    </div>
  )
}
