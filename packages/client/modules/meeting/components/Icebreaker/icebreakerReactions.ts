// ids are the emoji picker's, which sendIcebreakerReaction checks every reaction against
export const QUICK_REACTIONS = [
  {reactji: 'clap', emoji: '👏', label: 'Clap'},
  {reactji: '+1', emoji: '👍', label: 'Thumbs up'},
  {reactji: 'heart', emoji: '❤️', label: 'Heart'},
  {reactji: 'joy', emoji: '😂', label: 'Laugh'},
  {reactji: 'open_mouth', emoji: '😮', label: 'Wow'},
  {reactji: 'tada', emoji: '🎉', label: 'Party'}
] as const

export interface IcebreakerReactionSent {
  reactji: string
  senderName: string
  /** the viewport x of the button the viewer pressed, so their own reaction rises from it */
  originX?: number
}
