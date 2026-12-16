import {getGroupIdByReflectionId, getSuggestedGroupIds} from './suggestionLookup'

export type MergeableSuggestion = {
  readonly title?: string | null
  readonly reflectionIds: readonly string[]
}

export type MergeableGroup = {
  readonly id: string
  readonly titleIsUserDefined: boolean
  readonly sortOrder: number
  readonly reflections: readonly {readonly id: string}[]
}

export type SuggestedGroupMerge = {
  targetGroupId: string
  sourceGroupIds: string[]
  /** Null when the target keeps the title the team gave it, or the grouper wrote none */
  title: string | null
}

/**
 * Plans Accept all to end where grouping every suggestion by hand would: each group holding one of a
 * suggestion's cards joins the others, whole. Suggestions that share a group become one merge, so
 * none is left over. The target keeps a title the team gave it and otherwise takes the suggestion's.
 * Merges come in the order their topmost group sits in its column.
 */
const planSuggestedGroupMerges = (
  suggestions: readonly MergeableSuggestion[],
  groups: readonly MergeableGroup[]
) => {
  const groupById = new Map(groups.map((group) => [group.id, group]))
  const groupIdByReflectionId = getGroupIdByReflectionId(groups)
  let plannedMerges: {groupIds: Set<string>; title: string | null}[] = []
  for (const suggestion of suggestions) {
    const groupIds = getSuggestedGroupIds(suggestion, groupIdByReflectionId)
    if (groupIds.size < 2) continue
    const overlappingMerges = plannedMerges.filter((merge) =>
      [...groupIds].some((id) => merge.groupIds.has(id))
    )
    plannedMerges = [
      ...plannedMerges.filter((merge) => !overlappingMerges.includes(merge)),
      {
        groupIds: new Set([
          ...overlappingMerges.flatMap((merge) => [...merge.groupIds]),
          ...groupIds
        ]),
        title: overlappingMerges[0]?.title ?? (suggestion.title || null)
      }
    ]
  }
  const topSortOrder = ({groupIds}: {groupIds: Set<string>}) =>
    Math.min(...[...groupIds].map((id) => groupById.get(id)!.sortOrder))
  plannedMerges.sort((a, b) => topSortOrder(a) - topSortOrder(b))
  return plannedMerges.map(({groupIds, title}): SuggestedGroupMerge => {
    const [target, ...sources] = [...groupIds]
      .map((id) => groupById.get(id)!)
      .sort(
        (a, b) =>
          Number(b.titleIsUserDefined) - Number(a.titleIsUserDefined) ||
          b.reflections.length - a.reflections.length ||
          a.sortOrder - b.sortOrder
      )
    return {
      targetGroupId: target!.id,
      sourceGroupIds: sources.map(({id}) => id),
      title: target!.titleIsUserDefined ? null : title
    }
  })
}

export default planSuggestedGroupMerges
