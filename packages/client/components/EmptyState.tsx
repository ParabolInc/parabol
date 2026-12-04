import type {ReactNode} from 'react'
import EmptyDiscussionIllustration from '../../../static/images/illustrations/discussions.png'
import {cn} from '../ui/cn'

interface Props {
  className?: string
  children: ReactNode
}

const EmptyState = ({className, children}: Props) => (
  <div className={cn('m-auto flex min-h-0 flex-col px-6 py-3', className)}>
    <div className='mx-auto my-[14px] w-40 text-center min-[380px]:w-[260px]'>
      <img
        className='h-auto w-4/5 dark:brightness-[.94]'
        alt=''
        src={EmptyDiscussionIllustration}
      />
    </div>
    {children}
  </div>
)

export default EmptyState
