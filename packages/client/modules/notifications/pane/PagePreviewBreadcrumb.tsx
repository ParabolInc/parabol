import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PagePreviewBreadcrumb_page$key} from '../../../__generated__/PagePreviewBreadcrumb_page.graphql'
import {Autorenew} from '../../../ui/icons'
import {stripPageEmoji} from '../../../utils/getPageEmoji'
import getPageIcon from '../../../utils/getPageIcon'
import getPageDisplayTitle from '../../pages/getPageDisplayTitle'
import getVisibleBreadcrumbAncestors from '../../pages/getVisibleBreadcrumbAncestors'

interface Props {
  page: PagePreviewBreadcrumb_page$key
}

const PagePreviewBreadcrumb = ({page: pageRef}: Props) => {
  const page = useFragment(
    graphql`
      fragment PagePreviewBreadcrumb_page on Page {
        title
        isDatabase
        isSyncedBlock
        team {
          name
        }
        ancestors {
          id
          title
          team {
            name
          }
        }
      }
    `,
    pageRef
  )
  const {title, isDatabase, isSyncedBlock, ancestors} = page
  const {emoji, Icon} = isSyncedBlock
    ? {emoji: null, Icon: Autorenew}
    : getPageIcon(title, {isDatabase: !!isDatabase, isCanonical: true})
  const {visibleAncestors, hiddenAncestors} = getVisibleBreadcrumbAncestors(ancestors)
  const [oldestAncestor, parentAncestor] = visibleAncestors
  const leadingCrumbs = [
    (ancestors[0] ?? page).team?.name,
    oldestAncestor && (oldestAncestor.title || '<Untitled>'),
    hiddenAncestors.length > 0 && '…',
    parentAncestor && (parentAncestor.title || '<Untitled>')
  ].filter(Boolean)
  const pageTitle = getPageDisplayTitle(
    emoji ? stripPageEmoji(title ?? '', emoji) : title,
    isSyncedBlock
  )
  return (
    <div className='flex min-w-0 items-center gap-1.5'>
      {emoji ? (
        <span aria-hidden className='shrink-0 text-base leading-none'>
          {emoji}
        </span>
      ) : (
        Icon && <Icon className='size-4 shrink-0' />
      )}
      <span className='wrap-break-word min-w-0'>
        {leadingCrumbs.map((crumb) => `${crumb} / `).join('')}
        <span className='font-medium text-fg-primary'>{pageTitle}</span>
      </span>
    </div>
  )
}

export default PagePreviewBreadcrumb
