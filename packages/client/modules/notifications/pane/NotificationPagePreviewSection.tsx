import graphql from 'babel-plugin-relay/macro'
import type {ReactNode} from 'react'
import {useFragment} from 'react-relay'
import type {NotificationPagePreviewSection_page$key} from '../../../__generated__/NotificationPagePreviewSection_page.graphql'
import type {PageRoleEnum} from '../../../__generated__/useUpdatePageAccessMutation.graphql'
import getStrongestRole from '../../../utils/getStrongestRole'
import NotificationPageExcerptRoot from './NotificationPageExcerptRoot'
import NotificationPaneSection from './NotificationPaneSection'
import PageNoAccessNotice from './PageNoAccessNotice'
import PagePreviewCard from './PagePreviewCard'

interface Props {
  page: NotificationPagePreviewSection_page$key
  notificationId: string
  renderAside: (viewerRole: PageRoleEnum) => ReactNode
}

const NotificationPagePreviewSection = (props: Props) => {
  const {page: pageRef, notificationId, renderAside} = props
  const page = useFragment(
    graphql`
      fragment NotificationPagePreviewSection_page on Page {
        title
        isSyncedBlock
        access {
          viewer
          public
        }
        ...PagePreviewCard_page
      }
    `,
    pageRef
  )
  const viewerRole = getStrongestRole(page.access)
  return (
    <NotificationPaneSection label='The page'>
      {viewerRole != null ? (
        <PagePreviewCard page={page} aside={renderAside(viewerRole)}>
          <NotificationPageExcerptRoot notificationId={notificationId} />
        </PagePreviewCard>
      ) : (
        <PageNoAccessNotice title={page.title} isSyncedBlock={page.isSyncedBlock} />
      )}
    </NotificationPaneSection>
  )
}

export default NotificationPagePreviewSection
