// Safari before Big Sur has no Intl.ListFormat, so it gets commas instead of "and" or "or"
const formatNameList = (
  names: readonly string[],
  type: 'conjunction' | 'disjunction' = 'conjunction'
) =>
  Intl.ListFormat === undefined
    ? names.join(', ')
    : new Intl.ListFormat('en', {style: 'long', type}).format(names)

export default formatNameList
