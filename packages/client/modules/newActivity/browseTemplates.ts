import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import CATEGORY_KEYWORDS from '../../components/ActivityLibrary/categoryKeywords'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'
import {byLastActivity, findInOrder, type ListedTemplate} from './templateSelection'

// production's categories, named for when a team reaches for them
const BROWSE_CATEGORY_LABELS: Partial<Record<string, string>> = {
  retrospective: 'Sprints',
  postmortem: 'Incidents and launches',
  premortem: 'Before a project',
  feedback: 'Feedback',
  strategy: 'Planning',
  estimation: 'Estimation',
  standup: 'Standup',
  teamHealth: 'Team Health'
}

const CATEGORY_FILTER_PREFIX = 'category:'

interface BrowsableTemplate extends ListedTemplate {
  readonly category: string
}

export interface BrowseFilter {
  id: string
  label: string
  count: number
}

const isCustom = ({scope}: {scope: string}) => scope !== 'PUBLIC'

// All, Yours and Favorites, then the type's categories by size when it has more than one
export const getBrowseFilters = (
  templates: readonly BrowsableTemplate[],
  favoriteIds: readonly string[]
): BrowseFilter[] => {
  const categoryCounts = new Map<string, number>()
  templates.forEach(({category}) =>
    categoryCounts.set(category, (categoryCounts.get(category) ?? 0) + 1)
  )
  const categoryFilters =
    categoryCounts.size > 1
      ? [...categoryCounts]
          .toSorted(([, countA], [, countB]) => countB - countA)
          .map(([category, count]) => ({
            id: `${CATEGORY_FILTER_PREFIX}${category}`,
            label: BROWSE_CATEGORY_LABELS[category] ?? category,
            count
          }))
      : []
  const customCount = templates.filter(isCustom).length
  const favoriteCount = templates.filter(({id}) => favoriteIds.includes(id)).length
  return [
    {id: 'all', label: 'All', count: templates.length},
    {id: 'yours', label: 'Yours', count: customCount},
    {id: 'favorites', label: 'Favorites', count: favoriteCount},
    ...categoryFilters
  ].filter(({id, count}) => id === 'all' || count > 0)
}

export const filterTemplates = <T extends BrowsableTemplate>(
  templates: readonly T[],
  filterId: string,
  favoriteIds: readonly string[]
) => {
  if (filterId === 'yours') return templates.filter(isCustom)
  if (filterId === 'favorites') return templates.filter(({id}) => favoriteIds.includes(id))
  if (!filterId.startsWith(CATEGORY_FILTER_PREFIX)) return templates
  const category = filterId.slice(CATEGORY_FILTER_PREFIX.length)
  return templates.filter((template) => template.category === category)
}

// the viewer's own templates first, then Parabol's short list, then the rest in server order
export const orderForBrowsing = <T extends BrowsableTemplate>(
  templates: readonly T[],
  featuredIds: readonly string[]
) => {
  const customTemplates = templates.filter(isCustom).toSorted(byLastActivity)
  const publicTemplates = templates.filter((template) => !isCustom(template))
  const featuredTemplates = findInOrder(publicTemplates, featuredIds)
  const otherTemplates = publicTemplates.filter((template) => !featuredTemplates.includes(template))
  return [...customTemplates, ...featuredTemplates, ...otherTemplates]
}

interface SearchableTemplate {
  readonly name: string
  readonly type: MeetingTypeEnum
  readonly category: string
  readonly team: {readonly name: string}
  readonly prompts?: readonly {readonly question: string; readonly description: string}[]
  readonly dimensions?: readonly {
    readonly name: string
    readonly description: string
    readonly selectedScale: {readonly name: string}
  }[]
  readonly questions?: readonly {
    readonly question: string
    readonly category: {readonly name: string}
  }[]
}

const keywordsOf = (category: string) =>
  Object.entries(CATEGORY_KEYWORDS).find(([categoryId]) => categoryId === category)?.[1] ?? []

// the same words the activity library searches, plus Team Health's questions
export const getSearchDocument = (template: SearchableTemplate) =>
  [
    template.name,
    MEETING_TYPE_INFO[template.type].name,
    BROWSE_CATEGORY_LABELS[template.category] ?? '',
    template.category,
    template.team.name,
    keywordsOf(template.category),
    template.prompts?.flatMap(({question, description}) => [question, description]) ?? [],
    template.dimensions?.flatMap(({name, description, selectedScale}) => [
      name,
      description,
      selectedScale.name
    ]) ?? [],
    template.questions?.flatMap(({question, category}) => [question, category.name]) ?? []
  ]
    .flat()
    .join('-')
    .toLowerCase()
