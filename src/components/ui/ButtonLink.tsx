import type { ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'
import { buttonClassName, type ButtonVariant } from './buttonStyles'

type ButtonLinkProps = LinkProps & {
  variant?: ButtonVariant
  children: ReactNode
}

export function ButtonLink({
  variant = 'secondary',
  className,
  children,
  ...props
}: ButtonLinkProps) {
  return (
    <Link className={buttonClassName(variant, className)} {...props}>
      {children}
    </Link>
  )
}
