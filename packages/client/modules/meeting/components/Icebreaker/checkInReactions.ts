// the row's quick reactions, by the ids the emoji picker uses; the ⋯ beside them opens the whole picker
export const QUICK_REACTIONS = [
  {reactji: 'clap', emoji: '👏', label: 'Clap'},
  {reactji: '+1', emoji: '👍', label: 'Thumbs up'},
  {reactji: 'heart', emoji: '❤️', label: 'Heart'},
  {reactji: 'joy', emoji: '😂', label: 'Laugh'},
  {reactji: 'open_mouth', emoji: '😮', label: 'Wow'},
  {reactji: 'tada', emoji: '🎉', label: 'Party'}
] as const

export interface CheckInReactionSent {
  reactji: string
  senderName: string
  /** the viewport x of the button the viewer pressed, so their own reaction rises from it */
  originX?: number
}
