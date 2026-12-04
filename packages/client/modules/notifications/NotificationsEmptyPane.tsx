import type {ReactNode} from 'react'
import EmptyState from '../../components/EmptyState'
import {cn} from '../../ui/cn'

interface Props {
  title?: string
  message: string
  children?: ReactNode
}

const NotificationsEmptyPane = ({title, message, children}: Props) => (
  <EmptyState className='items-center text-center'>
    {title && <h2 className='m-0 font-semibold text-fg-primary text-lg leading-6'>{title}</h2>}
    <p className={cn('m-0', title && 'mt-1', 'max-w-80 text-fg-secondary text-sm leading-5')}>
      {message}
    </p>
    {children}
  </EmptyState>
)

export default NotificationsEmptyPane
