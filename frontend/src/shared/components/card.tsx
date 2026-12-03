import React from 'react'

interface CardProps {
  title: string
  children: React.ReactNode
  className?: string
}

export function Card({ title, children, className }: CardProps) {
  return (
    <div className={`card ${className || ''}`}>
      <h3 className="card-header font-display font-medium mb-3">{title}</h3>
      <div className="card-body">{children}</div>
    </div>
  )
}