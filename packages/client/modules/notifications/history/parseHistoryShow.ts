import {
  getDefaultHistoryShow,
  HISTORY_SHOW_CHOICES_BY_KIND,
  type HistoryShowKind,
  type HistoryShowValue
} from './historyShowChoices'

const parseHistoryShow = (
  kind: HistoryShowKind,
  showParam: unknown
): readonly HistoryShowValue[] => {
  if (typeof showParam !== 'string') return getDefaultHistoryShow(kind)
  const namedValues = new Set(showParam.split(','))
  const shownValues = HISTORY_SHOW_CHOICES_BY_KIND[kind]
    .map(({value}) => value)
    .filter((value) => namedValues.has(value))
  return shownValues.length > 0 ? shownValues : getDefaultHistoryShow(kind)
}

export default parseHistoryShow
