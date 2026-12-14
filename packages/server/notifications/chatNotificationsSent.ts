import {Counter} from 'prom-client'

// Registered by metricsHandler, which is too heavy an import for the chat tools' notifiers that count with it
const chatNotificationsSent = new Counter({
  name: 'parabol_chat_notifications_sent_total',
  help: 'Notifications delivered to Slack, Mattermost or Microsoft Teams, by service and event',
  labelNames: ['service', 'event'] as const,
  registers: []
})

export default chatNotificationsSent
