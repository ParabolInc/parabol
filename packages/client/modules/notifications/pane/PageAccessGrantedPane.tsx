import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PageAccessGrantedPane_notification$key} from '../../../__generated__/PageAccessGrantedPane_notification.graphql'
import BaseTag from '../../../components/Tag/BaseTag'
import getPageRoleLabel from '../../pages/getPageRoleLabel'
import NotificationGenericPane from './NotificationGenericPane'
import NotificationPagePreviewSection from './NotificationPagePreviewSection'
import PageContentExcerptOfPage from './PageContentExcerptOfPage'

interface Props {
  notification: PageAccessGrantedPane_notification$key
}

const PageAccessGrantedPane = ({notification: notificationRef}: Props) => {
  const notification = useFragment(
    graphql`
      fragment PageAccessGrantedPane_notification on NotifyPageAccessGranted {
        page {
          ...NotificationPagePreviewSection_page
          ...PageContentExcerptOfPage_page
        }
        ...NotificationGenericPane_notification
      }
    `,
    notificationRef
  )
  const {page} = notification
  return (
    <NotificationGenericPane notification={notification} place={null}>
      <NotificationPagePreviewSection
        page={page}
        label='The page'
        excerpt={<PageContentExcerptOfPage page={page} />}
        renderAside={(viewerRole) => (
          <BaseTag className='ml-0 bg-surface-well text-fg-primary'>
            {getPageRoleLabel(viewerRole)}
          </BaseTag>
        )}
      />
    </NotificationGenericPane>
  )
}

export default PageAccessGrantedPane
