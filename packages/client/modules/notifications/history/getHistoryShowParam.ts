import {
  getDefaultHistoryShow,
  type HistoryShowKind,
  type HistoryShowValue
} from './historyShowChoices'

const getHistoryShowParam = (
  kind: HistoryShowKind,
  values: readonly HistoryShowValue[]
): string | undefined => {
  const defaultValues = getDefaultHistoryShow(kind)
  const isDefault =
    values.length === defaultValues.length && defaultValues.every((value) => values.includes(value))
  return isDefault ? undefined : values.join(',')
}

export default getHistoryShowParam
