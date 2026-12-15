import {
  HISTORY_SHOW_CHOICES_BY_KIND,
  type HistoryShowKind,
  type HistoryShowValue
} from './historyShowChoices'

const MAX_NAMED_TEAM_PICKS = 2

const getHistoryShowLabel = (kind: HistoryShowKind, values: readonly HistoryShowValue[]) => {
  const choices = HISTORY_SHOW_CHOICES_BY_KIND[kind]
  const shortLabels = choices
    .filter(({value}) => values.includes(value))
    .map(({shortLabel}) => shortLabel)
  if (kind === 'organization') return `Show: ${shortLabels.join(', ')}`
  if (shortLabels.length === choices.length) return 'Show: All activity'
  const namedLabels = shortLabels.slice(0, MAX_NAMED_TEAM_PICKS).join(', ')
  const unnamedCount = shortLabels.length - MAX_NAMED_TEAM_PICKS
  return unnamedCount > 0 ? `Show: ${namedLabels} +${unnamedCount}` : `Show: ${namedLabels}`
}

export default getHistoryShowLabel
