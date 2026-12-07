import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PageAccessRequestedContent_notification$key} from '~/__generated__/PageAccessRequestedContent_notification.graphql'
import getPageRoleVerb from '../../../utils/getPageRoleVerb'
import getPageDisplayTitle from '../../pages/getPageDisplayTitle'
import getPageAccessGrantedLabel from '../getPageAccessGrantedLabel'
import getPageAccessRequestState from '../getPageAccessRequestState'
import useAnswerPageAccessRequest from '../useAnswerPageAccessRequest'
import type {NotificationContentRender} from './NotificationContent'

interface Props {
  notification: PageAccessRequestedContent_notification$key
  children: NotificationContentRender
}

const PageAccessRequestedContent = ({notification: notificationRef, children}: Props) => {
  const notification = useFragment(
    graphql`
      fragment PageAccessRequestedContent_notification on NotifyPageAccessRequested {
        createdAt
        name
        email
        picture
        role
        page {
          id
          title
          isSyncedBlock
          deletedAt
          access {
            viewer
            pendingRequests {
              reason
              user {
                id
                email
              }
            }
            users {
              role
              user {
                email
              }
            }
          }
        }
      }
    `,
    notificationRef
  )
  const {name, email, picture, role, page} = notification
  const requestState = getPageAccessRequestState(notification, Date.now())
  const [answer] = useAnswerPageAccessRequest(
    page.id,
    requestState.kind === 'pending' ? requestState.requesterId : null
  )
  const requesterName = name || email
  const isUnnamedSyncedBlock = page.isSyncedBlock && !page.title
  const pageName = isUnnamedSyncedBlock
    ? 'a synced block'
    : getPageDisplayTitle(page.title, page.isSyncedBlock)
  const resolution =
    requestState.kind === 'granted'
      ? {
          resolvedLabel: getPageAccessGrantedLabel(requestState.role),
          resolvedSentence: `${requesterName} can now ${getPageRoleVerb(requestState.role)} ${pageName}`
        }
      : {resolvedLabel: requestState.kind === 'handled' ? 'This request was handled' : undefined}
  return children({
    avatar: {kind: 'person', picture: picture ?? null},
    message: page.isSyncedBlock ? (
      <>
        <b>{requesterName}</b> wants to view{' '}
        {isUnnamedSyncedBlock ? (
          pageName
        ) : (
          <>
            the synced block <b>{pageName}</b>
          </>
        )}
      </>
    ) : (
      <>
        <b>{requesterName}</b> requested to <b>{getPageRoleVerb(role)}</b> <b>{pageName}</b>
      </>
    ),
    place: page.title || null,
    action:
      requestState.kind === 'pending'
        ? {label: 'Grant view', onAct: (onRefused) => answer('viewer', onRefused)}
        : null,
    ...resolution
  })
}

export default PageAccessRequestedContent
