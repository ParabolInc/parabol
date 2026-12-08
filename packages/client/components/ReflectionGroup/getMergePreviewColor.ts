// Categorical, so they don't flip with the theme: each outline lightens in dark mode to stay 3:1
// against the column, and each badge keeps its white text at 4.5:1
const mergePreviewColors = [
  {ring: 'ring-grape-600 dark:ring-grape-500', badge: 'bg-grape-600'},
  {ring: 'ring-jade-800 dark:ring-jade-500', badge: 'bg-jade-800'},
  {ring: 'ring-rose-700 dark:ring-rose-500', badge: 'bg-rose-700'},
  {ring: 'ring-sky-600 dark:ring-sky-500', badge: 'bg-sky-600'},
  {ring: 'ring-gold-700 dark:ring-gold-500', badge: 'bg-gold-700'},
  {ring: 'ring-aqua-700 dark:ring-aqua-500', badge: 'bg-aqua-700'}
] as const

/** The color Accept all's preview gives every group in one of its merges, counted from 1 */
const getMergePreviewColor = (mergeNumber: number) =>
  mergePreviewColors[(mergeNumber - 1) % mergePreviewColors.length]!

export default getMergePreviewColor
