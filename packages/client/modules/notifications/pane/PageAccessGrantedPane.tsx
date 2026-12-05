import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PageAccessGrantedPane_notification$key} from '../../../__generated__/PageAccessGrantedPane_notification.graphql'
import BaseTag from '../../../components/Tag/BaseTag'
import getStrongestRole from '../../../utils/getStrongestRole'
import getPageRoleLabel from '../../pages/getPageRoleLabel'
import NotificationGenericPane from './NotificationGenericPane'
import NotificationPageExcerptRoot from './NotificationPageExcerptRoot'
import NotificationPaneSection from './NotificationPaneSection'
import PageNoAccessNotice from './PageNoAccessNotice'
import PagePreviewCard from './PagePreviewCard'

interface Props {
  notification: PageAccessGrantedPane_notification$key
}

const PageAccessGrantedPane = ({notification: notificationRef}: Props) => {
  const notification = useFragment(
    graphql`
      fragment PageAccessGrantedPane_notification on NotifyPageAccessGranted {
        id
        page {
          title
          isSyncedBlock
          access {
            viewer
            public
          }
          ...PagePreviewCard_page
        }
        ...NotificationGenericPane_notification
      }
    `,
    notificationRef
  )
  const {id, page} = notification
  const viewerRole = getStrongestRole(page.access)
  return (
    <NotificationGenericPane notification={notification} place={null}>
      <NotificationPaneSection label='The page'>
        {viewerRole != null ? (
          <PagePreviewCard
            page={page}
            aside={
              <BaseTag className='ml-0 bg-surface-well text-fg-primary'>
                {getPageRoleLabel(viewerRole)}
              </BaseTag>
            }
          >
            <NotificationPageExcerptRoot notificationId={id} />
          </PagePreviewCard>
        ) : (
          <PageNoAccessNotice title={page.title} isSyncedBlock={page.isSyncedBlock} />
        )}
      </NotificationPaneSection>
    </NotificationGenericPane>
  )
}

export default PageAccessGrantedPane
