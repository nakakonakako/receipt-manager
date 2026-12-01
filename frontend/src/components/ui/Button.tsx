import React from 'react'

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'icon'
  children: React.ReactNode
  ref?: React.Ref<HTMLButtonElement>
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  className = '',
  children,
  ...props
}) => {
  const baseStyle =
    'min-h-11 sm:min-h-9 inline-flex items-center justify-center gap-2 font-semibold rounded-md transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] active:translate-y-px disabled:opacity-60 disabled:cursor-not-allowed disabled:active:translate-y-0'

  const variants = {
    primary: 'bg-[var(--rm-primary)] text-white hover:bg-[var(--rm-primary-hover)] active:bg-[var(--rm-primary-hover)] py-2 px-5 shadow-sm',
    secondary: 'border border-[var(--rm-border)] bg-white text-[var(--rm-text-secondary)] hover:bg-[var(--rm-surface-subtle)] active:bg-[var(--rm-surface-muted)] py-2 px-4',
    danger: 'text-[var(--rm-danger)] hover:bg-[var(--rm-danger-subtle)] active:bg-[var(--rm-danger-subtle)] px-3',
    icon: 'text-[var(--rm-primary)] hover:bg-[var(--rm-primary-subtle)] active:bg-[var(--rm-primary-subtle)] px-3 text-sm',
  }

  return (
    <button
      className={`${baseStyle} ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}
