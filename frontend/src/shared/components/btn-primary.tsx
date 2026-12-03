import React from 'react'

export function BtnPrimary({ children, onClick, className, ...props }: {
  children: React.ReactNode
  onClick?: () => void
  className?: string
  [props: string]: any
}) {
  return (
    <button
      onClick={onClick}
      className={`btn btn-primary ${className || ''}`}
      {...props}
    >
      {children}
    </button>
  )
}