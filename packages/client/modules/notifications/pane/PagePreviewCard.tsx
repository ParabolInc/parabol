import {Link} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import type {ReactNode} from 'react'
import {useFragment} from 'react-relay'
import type {PagePreviewCard_page$key} from '../../../__generated__/PagePreviewCard_page.graphql'
import getPagePath from '../../../tiptap/getPagePath'
import {getPageSlug} from '../../../tiptap/getPageSlug'
import accentTextLinkClassName from '../../../ui/accentTextLinkClassName'
import {cn} from '../../../ui/cn'
import relativeDate from '../../../utils/date/relativeDate'
import getPageDisplayTitle from '../../pages/getPageDisplayTitle'
import PagePreviewBreadcrumb from './PagePreviewBreadcrumb'
import paneObjectCardClassName from './paneObjectCardClassName'

interface Props {
  page: PagePreviewCard_page$key
  aside?: ReactNode
  dateText?: string
  showsTitle?: boolean
  children?: ReactNode
}

const PagePreviewCard = ({page: pageRef, aside, dateText, showsTitle = true, children}: Props) => {
  const page = useFragment(
    graphql`
      fragment PagePreviewCard_page on Page {
        id
        title
        updatedAt
        isSyncedBlock
        ...PagePreviewBreadcrumb_page
      }
    `,
    pageRef
  )
  const {id, title, updatedAt, isSyncedBlock} = page
  const {pageCode} = getPagePath(id, title)
  const footerDateText =
    dateText ?? (updatedAt ? `Edited ${relativeDate(updatedAt, {smallDiff: 'just now'})}` : null)
  return (
    <div className={cn('overflow-hidden', paneObjectCardClassName)}>
      <div className='flex items-center justify-between gap-3 border-hairline border-b px-5 py-2.5 text-fg-secondary text-xs'>
        <PagePreviewBreadcrumb page={page} />
        <div className='flex shrink-0 items-center gap-1.5 empty:hidden'>{aside}</div>
      </div>
      <div className='px-5 py-4'>
        {showsTitle && (
          <h4 className='m-0 font-semibold text-[22px] text-fg-primary leading-7'>
            {getPageDisplayTitle(title, isSyncedBlock)}
          </h4>
        )}
        {children}
      </div>
      <div className='border-hairline border-t px-5 py-2 text-fg-muted text-xs'>
        {footerDateText && `${footerDateText} · `}
        <Link
          to='/pages/$pageSlug'
          params={{pageSlug: getPageSlug(pageCode, title)}}
          preload={false}
          className={cn(accentTextLinkClassName, 'text-xs')}
        >
          Open page
        </Link>
      </div>
    </div>
  )
}

export default PagePreviewCard
