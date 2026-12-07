import type {ReactNode} from 'react'
import {cn} from '../../../ui/cn'
import paneObjectCardClassName from './paneObjectCardClassName'

interface Props {
  tile: ReactNode
  title: string
  tag?: ReactNode
  meta: string
}

const NotificationObjectCard = ({tile, title, tag, meta}: Props) => (
  <div className={cn('flex items-center gap-4 p-4', paneObjectCardClassName)}>
    <div aria-hidden>{tile}</div>
    <div className='wrap-break-word min-w-0'>
      <div className='flex items-center font-semibold text-base text-fg-primary leading-[22px]'>
        <span className='min-w-0'>{title}</span>
        {tag}
      </div>
      <div className='mt-0.5 text-[13px] text-fg-secondary leading-[18px]'>{meta}</div>
    </div>
  </div>
)

export default NotificationObjectCard
