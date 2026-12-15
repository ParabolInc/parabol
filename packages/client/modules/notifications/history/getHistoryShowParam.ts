import {
  getDefaultHistoryShow,
  HISTORY_SHOW_CHOICES_BY_KIND,
  type HistoryShowKind,
  type HistoryShowValue
} from './historyShowChoices'

const getHistoryShowParam = (
  kind: HistoryShowKind,
  values: readonly HistoryShowValue[]
): string | undefined => {
  const orderedValues = HISTORY_SHOW_CHOICES_BY_KIND[kind]
    .map(({value}) => value)
    .filter((value) => values.includes(value))
  const defaultValues = getDefaultHistoryShow(kind)
  const isDefault =
    orderedValues.length === defaultValues.length &&
    defaultValues.every((value) => orderedValues.includes(value))
  return isDefault || orderedValues.length === 0 ? undefined : orderedValues.join(',')
}

export default getHistoryShowParam
