import {Link, useMatchRoute} from '@tanstack/react-router'
import {forwardRef, type ReactNode, type Ref} from 'react'
import type {IconComponent} from '~/ui/icons'
import getUnreadCountBadgeText from '../../modules/notifications/getUnreadCountBadgeText'
import {cn} from '../../ui/cn'
import Badge from '../Badge/Badge'
import {LeftNavItem} from '../DashNavList/LeftNavItem'

interface Props {
  onClick?: () => void
  label: string
  href: string
  Icon: IconComponent
  exact?: boolean
  decoration?: ReactNode
  count?: {value: number; label: string}
  marksCurrentPage?: boolean
}

const LeftDashNavItem = forwardRef((props: Props, ref: Ref<HTMLDivElement>) => {
  const {label, Icon, href, onClick, exact, decoration, count, marksCurrentPage = true} = props
  const matchRoute = useMatchRoute()
  const match = matchRoute({to: href || '/', fuzzy: !exact})
  const isActive = marksCurrentPage && href && !!match
  const LinkWrapper = href ? Link : 'div'
  return (
    <div className='relative rounded-md' ref={ref}>
      <div
        data-highlighted={isActive ? '' : undefined}
        className={cn(
          'peer group relative my-0.5 flex w-full cursor-pointer items-center space-x-2 rounded-md border-l-[3px] border-l-transparent px-1 py-1 text-fg-nav text-sm leading-8 outline-hidden before:absolute before:inset-y-1 before:left-px before:w-[3px] before:rounded-full before:bg-transparent',
          'hover:bg-surface-nav-hover focus:bg-surface-nav-hover data-highlighted:bg-surface-nav-active data-highlighted:text-fg-primary data-highlighted:before:bg-(--color-accent-active)',
          !!decoration && 'isolate'
        )}
      >
        <LinkWrapper
          draggable={false}
          to={href}
          className={'flex w-full items-center text-inherit hover:text-inherit'}
          onClick={onClick}
        >
          {decoration}
          <div
            className={cn(
              'flex size-6 shrink-0 items-center justify-center rounded-sm bg-inherit text-fg-nav-muted group-data-highlighted:bg-surface-nav-active'
              // className
            )}
          >
            <Icon className={'sm size-5 transition-transform'} />
          </div>
          <LeftNavItem>
            <span className='pl-1'>{label}</span>
          </LeftNavItem>
          {count && count.value > 0 && (
            <div className='ml-auto flex items-center pl-2'>
              <Badge aria-hidden className='bg-surface-selected text-fg-selected shadow-none'>
                {getUnreadCountBadgeText(count.value)}
              </Badge>
              <span className='sr-only'> {count.label}</span>
            </div>
          )}
        </LinkWrapper>
      </div>
    </div>
  )
})

export default LeftDashNavItem
