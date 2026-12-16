import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {useFragment} from 'react-relay'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import type {TemplateBrowser_templates$key} from '../../__generated__/TemplateBrowser_templates.graphql'
import useFilteredItems from '../../hooks/useFilteredItems'
import BrowseFilterList from './BrowseFilterList'
import {
  filterTemplates,
  getBrowseFilters,
  getSearchDocument,
  orderForBrowsing
} from './browseTemplates'
import FEATURED_TEMPLATE_IDS from './featuredTemplateIds'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'
import TemplateBrowserHeader from './TemplateBrowserHeader'
import TemplateBrowserRow from './TemplateBrowserRow'

interface Props {
  type: MeetingTypeEnum
  templatesRef: TemplateBrowser_templates$key
  favoriteIds: readonly string[]
  query: string
  onQueryChange: (query: string) => void
  isSearchFocused: boolean
  searchPlaceholder: string
  onPickTemplate: (type: MeetingTypeEnum, templateId: string) => void
  onClose: () => void
}

const TemplateBrowser = (props: Props) => {
  const {type, templatesRef, favoriteIds, query, onQueryChange, onPickTemplate, onClose} = props
  const {isSearchFocused, searchPlaceholder} = props
  const templates = useFragment(
    graphql`
      fragment TemplateBrowser_templates on MeetingTemplate @relay(plural: true) {
        id
        type
        scope
        category
        name
        teamId
        orgId
        lastUsedAt
        updatedAt
        team {
          name
        }
        ... on PromptTemplate {
          prompts {
            question
            description
          }
        }
        ... on PokerTemplate {
          dimensions {
            name
            description
            selectedScale {
              name
            }
          }
        }
        ... on TeamHealthTemplate {
          questions {
            question
            category {
              name
            }
          }
        }
        ...TemplateBrowserRow_template
      }
    `,
    templatesRef
  )
  const [filterId, setFilterId] = useState('all')
  const searchText = query.trim().toLowerCase()
  const matchingTemplates = useFilteredItems(searchText, templates, getSearchDocument)
  const isSearching = searchText.length > 0
  const typeTemplates = templates.filter((template) => template.type === type)
  const filters = getBrowseFilters(typeTemplates, favoriteIds)
  // a search never lists check-ins: each type's rail button is the way to them
  const listedTemplates = isSearching
    ? matchingTemplates.filter((template) => template.type !== 'action')
    : orderForBrowsing(
        filterTemplates(typeTemplates, filterId, favoriteIds),
        FEATURED_TEMPLATE_IDS[type] ?? []
      )
  const title = isSearching
    ? `Templates matching “${query.trim()}”`
    : MEETING_TYPE_INFO[type].allTemplatesTitle
  return (
    <section aria-label={title} className='flex min-h-0 min-w-0 flex-1 flex-col'>
      <TemplateBrowserHeader
        title={title}
        query={query}
        onQueryChange={onQueryChange}
        isSearchFocused={isSearchFocused}
        searchPlaceholder={searchPlaceholder}
        onClose={onClose}
        filters={isSearching ? null : filters}
        filterId={filterId}
        onSelectFilter={setFilterId}
      />
      <div className='flex min-h-0 flex-1'>
        {!isSearching && (
          <BrowseFilterList filters={filters} filterId={filterId} onSelectFilter={setFilterId} />
        )}
        <div className='min-w-0 flex-1 overflow-y-auto p-2 md:p-3'>
          {listedTemplates.length === 0 && (
            <p className='m-0 p-4 text-fg-secondary text-sm'>No templates match.</p>
          )}
          {listedTemplates.map((template) => (
            <TemplateBrowserRow
              key={template.id}
              templateRef={template}
              showType={isSearching}
              isFavorite={favoriteIds.includes(template.id)}
              onPick={onPickTemplate}
            />
          ))}
        </div>
      </div>
    </section>
  )
}

export default TemplateBrowser
