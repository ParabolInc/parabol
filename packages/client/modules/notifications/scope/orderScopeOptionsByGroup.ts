import type {ScopeOption} from './ScopeFilterValue'

const orderScopeOptionsByGroup = (
  matches: readonly ScopeOption[],
  options: readonly ScopeOption[]
) => {
  const groupPositions = new Map<string | undefined, number>()
  options.forEach(({group}) => {
    if (!groupPositions.has(group)) groupPositions.set(group, groupPositions.size)
  })
  return [...matches].sort(
    (optionA, optionB) =>
      (groupPositions.get(optionA.group) ?? 0) - (groupPositions.get(optionB.group) ?? 0)
  )
}

export default orderScopeOptionsByGroup
