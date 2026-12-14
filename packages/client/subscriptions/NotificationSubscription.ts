import graphql from 'babel-plugin-relay/macro'
import {commitLocalUpdate} from 'relay-runtime'
import type {InvalidateSessionsMutation_notification$data} from '~/__generated__/InvalidateSessionsMutation_notification.graphql'
import type {NotificationSubscription_meetingStageTimeLimitEnd$data} from '~/__generated__/NotificationSubscription_meetingStageTimeLimitEnd.graphql'
import type {NotificationSubscription_paymentRejected$data} from '~/__generated__/NotificationSubscription_paymentRejected.graphql'
import {archiveTimelineEventNotificationUpdater} from '~/mutations/ArchiveTimelineEventMutation'
import {endCheckInNotificationUpdater} from '~/mutations/EndCheckInMutation'
import {endRetrospectiveNotificationUpdater} from '~/mutations/EndRetrospectiveMutation'
import type {
  NotificationSubscription$data,
  NotificationSubscription as TNotificationSubscription
} from '../__generated__/NotificationSubscription.graphql'
import {acceptTeamInvitationNotificationUpdater} from '../mutations/AcceptTeamInvitationMutation'
import {addIntegrationNotificationUpdater} from '../mutations/AddIntegrationMutation'
import {addOrgMutationNotificationUpdater} from '../mutations/AddOrgMutation'
import {addTeamMutationNotificationUpdater} from '../mutations/AddTeamMutation'
import {
  createTaskNotificationOnNext,
  createTaskNotificationUpdater
} from '../mutations/CreateTaskMutation'
import handleAddNotifications from '../mutations/handlers/handleAddNotifications'
import putSupportThreadInViewerList from '../mutations/handlers/putSupportThreadInViewerList'
import {
  removeOrgUsersNotificationOnNext,
  removeOrgUsersNotificationUpdater
} from '../mutations/RemoveOrgUsersMutation'
import {
  removeTeamMemberNotificationOnNext,
  removeTeamMemberNotificationUpdater
} from '../mutations/RemoveTeamMemberMutation'
import {popNotificationToastOnNext} from '../mutations/toasts/popNotificationToast'
import {updateNotificationToastOnNext} from '../mutations/toasts/updateNotificationToast'
import {handleCreatePage} from '../mutations/useCreatePageMutation'
import {handleUpdatePage} from '../mutations/useUpdatePageMutation'
import type {OnNextHandler, OnNextNavigateContext, SharedUpdater} from '../types/relayMutations'
import archivePageNotificationUpdater from './archivePageNotificationUpdater'
import {createSubscription} from './createSubscription'

graphql`
  fragment NotificationSubscription_paymentRejected on StripeFailPaymentPayload {
    paymentRejectedNotification: notification {
      type
      organization {
        id
        name
      }
      ...PaymentRejected_notification
    }
  }
`
graphql`
  fragment NotificationSubscription_meetingStageTimeLimitEnd on MeetingStageTimeLimitPayload {
    timeLimitNotification: notification {
      ...MeetingStageTimeLimitEnd_notification
      type
      meeting {
        id
        name
        team {
          id
          name
        }
      }
    }
  }
`

const subscription = graphql`
  subscription NotificationSubscription {
    notificationSubscription {
      fieldName
      AcceptTeamInvitationPayload {
        ...AcceptTeamInvitationMutationReply @relay(mask: false)
        ...AcceptTeamInvitationMutation_notification @relay(mask: false)
      }
      AddedNotification {
        addedNotification {
          ...NotificationPicker_notification @relay(mask: false)
          ...NotificationListRow_notification @relay(mask: false)
        }
        user {
          id
          unreadNotificationCount
        }
        ...popNotificationToast_notification @relay(mask: false)
      }
      ArchivePagePayload {
        ...useArchivePageMutation_notification @relay(mask: false)
      }
      UpdatedNotification {
        updatedNotification {
          ...NotificationPicker_notification @relay(mask: false)
        }
        user {
          id
          unreadNotificationCount
        }
        ...updateNotificationToast_notification @relay(mask: false)
      }

      RemoveIntegrationSearchQueryPayload {
        ...useRemoveIntegrationSearchQueryMutation_notification @relay(mask: false)
      }
      AddOrgPayload {
        ...AddOrgMutation_notification @relay(mask: false)
      }
      AddTeamPayload {
        ...AddTeamMutation_notification @relay(mask: false)
      }
      AddIntegrationPayload {
        ...AddIntegrationMutation_notification @relay(mask: false)
      }
      ArchiveTimelineEventPayload {
        ...ArchiveTimelineEventMutation_notification @relay(mask: false)
      }
      SetNotificationStatusPayload {
        ...SetNotificationStatusMutation_notification @relay(mask: false)
      }
      CreateTaskPayload {
        ...CreateTaskMutation_notification @relay(mask: false)
      }
      EndCheckInPayload {
        ...EndCheckInMutation_notification @relay(mask: false)
      }
      EndRetrospectivePayload {
        ...EndRetrospectiveMutation_notification @relay(mask: false)
      }
      RemoveOrgUsersPayload {
        ...RemoveOrgUsersMutation_notification @relay(mask: false)
      }
      RemoveTeamMemberPayload {
        ...RemoveTeamMemberMutation_notification @relay(mask: false)
      }
      InvalidateSessionsPayload {
        ...InvalidateSessionsMutation_notification @relay(mask: false)
      }
      PersistIntegrationSearchQueryPayload {
        ...usePersistIntegrationSearchQueryMutation_notification @relay(mask: false)
      }

      AuthTokenPayload {
        id
      }
      MeetingStageTimeLimitPayload {
        # ScheduledJob Result
        ...NotificationSubscription_meetingStageTimeLimitEnd @relay(mask: false)
      }

      StripeFailPaymentPayload {
        ...NotificationSubscription_paymentRejected @relay(mask: false)
      }

      # ConnectSocket
      User {
        id
        isConnected
        lastSeenAt
      }

      # DisconnectSocket
      DisconnectSocketPayload {
        user {
          id
          isConnected
        }
      }

      # New Feature Broadcasts
      AddNewFeaturePayload {
        newFeature {
          id
          actionButtonCopy
          snackbarMessage
          url
        }
      }

      JiraIssue {
        id
        summary
        descriptionHTML
      }

      IntegrationService {
        ...TaskFooterIntegrateMenuServiceRepos_service @relay(mask: false)
        ...azureDevOpsSharedProjects_service
      }

      ToggleFeatureFlagPayload {
        featureFlag {
          featureName
          enabled
        }
      }
      UpdateUserThemePayload {
        user {
          id
          theme
        }
      }
      MarkWhatsNewReadPayload {
        ...useMarkWhatsNewReadMutation_notification @relay(mask: false)
      }
      CreatePagePayload {
        ...useCreatePageMutation_notification @relay(mask: false)
      }
      UpdatePagePayload {
        ...useUpdatePageMutation_notification @relay(mask: false)
      }
      UpdatePageAccessPayload {
        ...useUpdatePageAccessMutation_notification @relay(mask: false)
      }
      ExportPagesToConfluencePayload {
        ...useExportPagesToConfluenceMutation_notification @relay(mask: false)
      }
      AddSupportThreadMemberPayload {
        ...useAddSupportThreadMemberMutation_notification @relay(mask: false)
      }
      CreateSupportThreadPayload {
        ...useCreateSupportThreadMutation_notification @relay(mask: false)
      }
      AddSupportMessagePayload {
        ...useAddSupportMessageMutation_notification @relay(mask: false)
      }
      UpdateSupportMessagePayload {
        thread {
          id
        }
        message {
          id
        }
      }
      SetSupportThreadStatusPayload {
        ...useSetSupportThreadStatusMutation_notification @relay(mask: false)
      }
      SetSupportThreadSeenPayload {
        ...useSetSupportThreadSeenMutation_notification @relay(mask: false)
      }
      SetSupportTypingPayload {
        thread {
          id
          typingAuthors {
            userId
            name
            picture
            isStaff
          }
        }
      }
      UpdateSupportStaffPresencePayload {
        thread {
          id
          isStaffOnline
        }
      }
    }
  }
`

type NextHandler = OnNextHandler<
  TNotificationSubscription['response']['notificationSubscription']['AuthTokenPayload'],
  OnNextNavigateContext
>

const stripeFailPaymentNotificationOnNext: OnNextHandler<
  NotificationSubscription_paymentRejected$data,
  OnNextNavigateContext
> = (payload, {atmosphere, navigate}) => {
  if (!payload) return
  const {paymentRejectedNotification} = payload
  const {organization} = paymentRejectedNotification
  if (!organization) return
  const {id: orgId, name: orgName} = organization
  atmosphere.eventEmitter.emit('addSnackbar', {
    key: `rejectedPayment:${orgId}`,
    autoDismiss: 10,
    message: `Your credit card for ${orgName} was rejected.`,
    action: {
      label: 'Fix it!',
      callback: () => {
        navigate({to: '/me/organizations/$orgId', params: {orgId}})
      }
    }
  })
}

// there's a bug in relay compiler that only shows part of the discriminated union
const meetingStageTimeLimitOnNext: OnNextHandler<
  NotificationSubscription_meetingStageTimeLimitEnd$data,
  OnNextNavigateContext
> = (payload: any, {atmosphere, navigate}) => {
  if (!payload || payload.__typename !== 'MeetingStageTimeLimitPayload') return
  const {timeLimitNotification} = payload
  const {meeting} = timeLimitNotification
  const {name: meetingName, team, id: meetingId} = meeting
  const {name: teamName} = team
  atmosphere.eventEmitter.emit('addSnackbar', {
    key: `meetingStageLimitReached:${meetingId}`,
    autoDismiss: 10,
    message: `${meetingName} for ${teamName} is ready to move forward!`,
    action: {
      label: 'Go there',
      callback: () => {
        navigate({to: '/meet/$meetingId', params: {meetingId}})
      }
    }
  })
}

const meetingStageTimeLimitUpdater: SharedUpdater<any> = (payload, {store}) => {
  const notification = payload.getLinkedRecord('notification')
  handleAddNotifications(notification, store)
}

const stripeFailPaymentNotificationUpdater: SharedUpdater<any> = (payload, {store}) => {
  const notification = payload.getLinkedRecord('notification')
  handleAddNotifications(notification, store)
}

const addNewFeatureNotificationUpdater: SharedUpdater<any> = (payload, {store}) => {
  const viewer = store.getRoot().getLinkedRecord('viewer')
  const newFeature = payload.getLinkedRecord('newFeature')
  viewer?.setLinkedRecord(newFeature, 'newFeature')
}

const authTokenNotificationOnNext: NextHandler = (_payload, {atmosphere}) => {
  // Invalidate viewer only after refreshSession completes so the server has already
  // updated extra.authToken to the new token. Invalidating immediately would trigger
  // a Relay refetch while the old token's jti is being blacklisted mid-mutation,
  // causing useCheckBlacklist to null out authToken on the concurrent query.
  atmosphere.refreshSession(() => {
    commitLocalUpdate(atmosphere, (store) => {
      store.getRoot().getLinkedRecord('viewer')?.invalidateRecord()
    })
  })
}

const invalidateSessionsNotificationOnNext: OnNextHandler<
  InvalidateSessionsMutation_notification$data,
  OnNextNavigateContext
> = (_payload, {atmosphere}) => {
  atmosphere.invalidateSession('You’ve been logged out from another device')
}

const addedNotificationUpdater: SharedUpdater<any> = (payload, context) => {
  const notification = payload.getLinkedRecord('addedNotification')
  if (!notification) return
  handleAddNotifications(notification, context.store)
}

const createPageNotificationUpdater: SharedUpdater<any> = (payload, context) => {
  const newPage = payload.getLinkedRecord('page')
  handleCreatePage(newPage, context)
}

const updatePageNotificationUpdater: SharedUpdater<
  NotificationSubscription$data['notificationSubscription']['UpdatePagePayload']
> = (payload, context) => {
  handleUpdatePage(payload, context)
}

const updatePageAccessNotificationUpdater: SharedUpdater<
  NotificationSubscription$data['notificationSubscription']['UpdatePageAccessPayload']
> = (payload, context) => {
  handleUpdatePage(payload, context)
  const page = payload.getLinkedRecord('page')
  if (!page) return
  const pageId = page.getValue('id') as string
  const publicRecord = context.store.getRoot().getLinkedRecord('public')
  publicRecord?.setLinkedRecord(page, 'page', {pageId})
}

const putEventThreadInViewerList: SharedUpdater<
  | NotificationSubscription$data['notificationSubscription']['CreateSupportThreadPayload']
  | NotificationSubscription$data['notificationSubscription']['AddSupportThreadMemberPayload']
> = (payload, {store}) => {
  putSupportThreadInViewerList(payload.getLinkedRecord('thread'), store)
}

const updateHandlers = {
  AcceptTeamInvitationPayload: acceptTeamInvitationNotificationUpdater,
  AddNewFeaturePayload: addNewFeatureNotificationUpdater,
  AddOrgPayload: addOrgMutationNotificationUpdater,
  AddIntegrationPayload: addIntegrationNotificationUpdater,
  AddTeamPayload: addTeamMutationNotificationUpdater,
  AddedNotification: addedNotificationUpdater,
  ArchivePagePayload: archivePageNotificationUpdater,
  CreateTaskPayload: createTaskNotificationUpdater,
  CreatePagePayload: createPageNotificationUpdater,
  UpdatePagePayload: updatePageNotificationUpdater,
  UpdatePageAccessPayload: updatePageAccessNotificationUpdater,
  EndCheckInPayload: endCheckInNotificationUpdater,
  EndRetrospectivePayload: endRetrospectiveNotificationUpdater,
  MeetingStageTimeLimitPayload: meetingStageTimeLimitUpdater,
  RemoveOrgUsersPayload: removeOrgUsersNotificationUpdater,
  RemoveTeamMemberPayload: removeTeamMemberNotificationUpdater,
  StripeFailPaymentPayload: stripeFailPaymentNotificationUpdater,
  ArchiveTimelineEventPayload: archiveTimelineEventNotificationUpdater,
  CreateSupportThreadPayload: putEventThreadInViewerList,
  AddSupportThreadMemberPayload: putEventThreadInViewerList
} as const

const onNextHandlers = {
  AuthTokenPayload: authTokenNotificationOnNext,
  CreateTaskPayload: createTaskNotificationOnNext,
  RemoveOrgUsersPayload: removeOrgUsersNotificationOnNext,
  RemoveTeamMemberPayload: removeTeamMemberNotificationOnNext,
  StripeFailPaymentPayload: stripeFailPaymentNotificationOnNext,
  MeetingStageTimeLimitPayload: meetingStageTimeLimitOnNext,
  InvalidateSessionsPayload: invalidateSessionsNotificationOnNext,
  AddedNotification: popNotificationToastOnNext,
  UpdatedNotification: updateNotificationToastOnNext
} as const

export default createSubscription(subscription, onNextHandlers, updateHandlers)
