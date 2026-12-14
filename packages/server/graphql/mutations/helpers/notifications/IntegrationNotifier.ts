import {
  getNotifyCapability,
  listNotifyCapabilities
} from '../../../../integrations/platform/notifierRegistry'
import type {DataLoaderWorker} from '../../../graphql'
import {createNotifier, type Notifier} from './Notifier'
import {PushNotifier} from './PushNotifier'

const chatNotifiers: Notifier[] = listNotifyCapabilities().map(({notify}) => ({
  ...createNotifier(notify.loadNotifiers),
  sendNotificationToUser: notify.sendNotificationToUser
}))
const notifiers = [...chatNotifiers, PushNotifier]

/** Tells the places a chat tool posts for a team that its setup changed, e.g. a webhook's URL */
export const notifyIntegrationUpdated = async (
  service: string,
  dataLoader: DataLoaderWorker,
  teamId: string,
  userId: string
) => {
  const notify = getNotifyCapability(service)
  if (!notify) return
  await createNotifier(notify.loadNotifiers).integrationUpdated(dataLoader, teamId, userId)
}

export const IntegrationNotifier: Notifier = {
  async startMeeting(dataLoader, meetingId, teamId) {
    await Promise.allSettled(
      notifiers.map(async (notifier) => notifier.startMeeting(dataLoader, meetingId, teamId))
    )
  },
  async updateMeeting(dataLoader, meetingId, teamId) {
    await Promise.allSettled(
      notifiers.map(async (notifier) => notifier.updateMeeting?.(dataLoader, meetingId, teamId))
    )
  },
  async endMeeting(dataLoader, meetingId, teamId) {
    await Promise.allSettled(
      notifiers.map(async (notifier) => notifier.endMeeting(dataLoader, meetingId, teamId))
    )
  },
  async startTimeLimit(dataLoader, scheduledEndTime, meetingId, teamId) {
    await Promise.allSettled(
      notifiers.map(async (notifier) =>
        notifier.startTimeLimit(dataLoader, scheduledEndTime, meetingId, teamId)
      )
    )
  },
  async endTimeLimit(dataLoader, meetingId, teamId) {
    await Promise.allSettled(
      notifiers.map(async (notifier) => notifier.endTimeLimit(dataLoader, meetingId, teamId))
    )
  },
  async teamHealthResponseReminder(dataLoader, meetingId, teamId, progress) {
    await Promise.allSettled(
      notifiers.map(async (notifier) =>
        notifier.teamHealthResponseReminder(dataLoader, meetingId, teamId, progress)
      )
    )
  },
  async integrationUpdated(dataLoader, teamId, userId) {
    await Promise.allSettled(
      notifiers.map(async (notifier) => notifier.integrationUpdated(dataLoader, teamId, userId))
    )
  },
  async standupResponseSubmitted(dataLoader, meetingId, teamId, userId) {
    await Promise.allSettled(
      notifiers.map(async (notifier) =>
        notifier.standupResponseSubmitted(dataLoader, meetingId, teamId, userId)
      )
    )
  },
  async sendNotificationToUser(dataLoader, notification, userId) {
    await Promise.allSettled(
      notifiers.map(async (notifier) =>
        notifier.sendNotificationToUser?.(dataLoader, notification, userId)
      )
    )
  }
}
