import type { ReactNode } from 'react'

export type Property = {
  label?: string
  value: ReactNode | Array<string>
}

export type Diagnostic = ReactNode
