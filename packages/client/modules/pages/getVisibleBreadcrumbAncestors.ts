const getVisibleBreadcrumbAncestors = <Ancestor>(
  ancestors: readonly Ancestor[]
): {visibleAncestors: readonly Ancestor[]; hiddenAncestors: readonly Ancestor[]} => {
  if (ancestors.length <= 2) return {visibleAncestors: ancestors, hiddenAncestors: []}
  return {
    visibleAncestors: [ancestors[0]!, ancestors[ancestors.length - 1]!],
    hiddenAncestors: ancestors.slice(1, -1)
  }
}

export default getVisibleBreadcrumbAncestors
