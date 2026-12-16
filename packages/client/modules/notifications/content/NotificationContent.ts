import type {ReactNode} from 'react'

export type NotificationAvatarSource =
  | {kind: 'person'; picture: string | null}
  | {kind: 'anonymous'}
  | {kind: 'parabol'}
  | {kind: 'organization'; picture: string | null}

export type NotificationContentAction =
  | {label: string; shortLabel?: string; wrapLabel?: boolean; href: string}
  | {
      label: string
      shortLabel?: string
      wrapLabel?: boolean
      onAct: (onRefused: () => void) => void
    }

export interface NotificationContent {
  avatar: NotificationAvatarSource
  message: ReactNode
  place: string | null
  action: NotificationContentAction | null
  resolvedLabel?: string
  resolvedSentence?: string
}

export type NotificationContentRender = (content: NotificationContent) => ReactNode
