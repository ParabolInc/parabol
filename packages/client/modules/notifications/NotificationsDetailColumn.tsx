import type {ReactNode, RefObject} from 'react'
import {cn} from '../../ui/cn'

interface Props {
  paneRef: RefObject<HTMLDivElement | null>
  isOpen: boolean
  backLink: ReactNode
  hint: ReactNode
  children: ReactNode
  emptyState: ReactNode
}

const NotificationsDetailColumn = ({
  paneRef,
  isOpen,
  backLink,
  hint,
  children,
  emptyState
}: Props) => (
  <div
    ref={paneRef}
    data-notifications-detail-column
    className={cn(
      'sidebar-left:flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto bg-surface-app',
      isOpen ? 'flex' : 'hidden'
    )}
  >
    {isOpen ? (
      <div className='@container flex flex-1 flex-col'>
        {backLink}
        <div className='mx-auto flex w-full max-w-180 flex-1 flex-col px-4 sidebar-left:px-8 pt-6 sidebar-left:pt-8 pb-12 sidebar-left:pb-16'>
          {children}
          {hint}
        </div>
      </div>
    ) : (
      emptyState
    )}
  </div>
)

export default NotificationsDetailColumn
