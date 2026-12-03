import React from 'react'

export function BtnSecondary({ children, onClick, className, ...props }: {
  children: React.ReactNode
  onClick?: () => void
  className?: string
  [props: string]: any
}) {
  return (
    <button
      onClick={onClick}
      className={`btn btn-secondary ${className || ''}`}
      {...props}
    >
      {children}
    </button>
  )
}