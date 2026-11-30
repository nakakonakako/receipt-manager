import React from 'react'
import { getPresetIcon } from '../utils/presetIcons'

interface PresetIconProps {
  value?: string | null
  size?: number
  className?: string
}

/** Draws a CSV preset's saved icon value as its Lucide icon. */
export const PresetIcon: React.FC<PresetIconProps> = ({
  value,
  size = 20,
  className,
}) => {
  const { Icon } = getPresetIcon(value)
  return <Icon size={size} className={className} aria-hidden="true" />
}
