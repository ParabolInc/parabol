import type {SVGProps} from 'react'
import {cn} from '../cn'

const Pause = ({className, ...props}: SVGProps<SVGSVGElement>) => (
  <svg
    viewBox='0 0 24 24'
    aria-hidden='true'
    focusable='false'
    {...props}
    className={cn(
      'inline-block h-[1em] w-[1em] shrink-0 select-none fill-current text-[24px]',
      className
    )}
  >
    <path d='M6 19h4V5H6zm8-14v14h4V5z' />
  </svg>
)

export default Pause
