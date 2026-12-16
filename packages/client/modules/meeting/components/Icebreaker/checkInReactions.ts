import type {CheckInReactionEnum} from '../../../../__generated__/useSendCheckInReactionMutation.graphql'

// the reactions the row offers, in its order; the server takes no others
export const CHECK_IN_REACTIONS = [
  {reaction: 'CLAP', emoji: '👏', label: 'Clap'},
  {reaction: 'THUMBS_UP', emoji: '👍', label: 'Thumbs up'},
  {reaction: 'HEART', emoji: '❤️', label: 'Heart'},
  {reaction: 'LAUGH', emoji: '😂', label: 'Laugh'},
  {reaction: 'WOW', emoji: '😮', label: 'Wow'},
  {reaction: 'PARTY', emoji: '🎉', label: 'Party'}
] as const satisfies readonly {reaction: CheckInReactionEnum; emoji: string; label: string}[]

export interface CheckInReactionSent {
  reaction: CheckInReactionEnum
  senderName: string
  /** the viewport x of the button the viewer pressed, so their own reaction rises from it */
  originX?: number
}
