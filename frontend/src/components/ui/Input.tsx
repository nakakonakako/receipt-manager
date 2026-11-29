import React, { useId } from 'react'

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
}

export const Input: React.FC<InputProps> = ({
  label,
  className = '',
  ...props
}) => {
  const generatedId = useId()
  const inputId = props.id ?? generatedId
  const inputClassName = [
    'rm-field w-full px-3 py-2 focus:border-[var(--rm-primary)]',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  if (label) {
    return (
      <div>
        <label htmlFor={inputId} className="block text-sm font-medium text-[var(--rm-text-secondary)] mb-1">
          {label}
        </label>
        <input id={inputId} className={inputClassName} {...props} />
      </div>
    )
  }

  return <input className={inputClassName} {...props} />
}
