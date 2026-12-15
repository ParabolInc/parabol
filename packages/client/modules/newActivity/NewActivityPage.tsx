import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {useFragment} from 'react-relay'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import type {NewActivityPage_viewer$key} from '../../__generated__/NewActivityPage_viewer.graphql'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import {cn} from '../../ui/cn'
import MeetingTypeList from './MeetingTypeList'
import NewActivityHeader from './NewActivityHeader'
import NewActivityPanel from './NewActivityPanel'
import TemplateBrowser from './TemplateBrowser'

interface Props {
  viewerRef: NewActivityPage_viewer$key
}

const NewActivityPage = (props: Props) => {
  const {viewerRef} = props
  const viewer = useFragment(
    graphql`
      fragment NewActivityPage_viewer on User {
        preferredTeamId
        favoriteTemplates {
          id
        }
        teams {
          id
          lastMeetingType
          ...NewActivityPanel_teams
        }
        availableTemplates(first: 2000) @connection(key: "ActivityLibrary_availableTemplates") {
          edges {
            node {
              type
              ...NewActivityPanel_templates
              ...TemplateBrowser_templates
            }
          }
        }
      }
    `,
    viewerRef
  )
  useDocumentTitle('Start a meeting | Parabol', 'Start a meeting')
  const {preferredTeamId, favoriteTemplates, teams, availableTemplates} = viewer
  const [type, setType] = useState<MeetingTypeEnum>(
    () => teams.find(({id}) => id === preferredTeamId)?.lastMeetingType ?? 'retrospective'
  )
  // a pick stays local until Start, so looking around never changes a team's template
  const [picks, setPicks] = useState<Partial<Record<MeetingTypeEnum, string>>>({})
  const [chosenTeamId, setChosenTeamId] = useState(preferredTeamId)
  const [browseType, setBrowseType] = useState<MeetingTypeEnum | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [isSearchFocused, setIsSearchFocused] = useState(false)
  const templates = availableTemplates.edges.map(({node}) => node)
  const searchableCount = templates.filter((template) => template.type !== 'action').length
  const isBrowsing = browseType !== null || searchQuery.trim().length > 0
  const closeBrowser = () => {
    setBrowseType(null)
    setSearchQuery('')
    setIsSearchFocused(false)
  }
  const pickTemplate = (templateType: MeetingTypeEnum, templateId: string) => {
    setType(templateType)
    setPicks((prev) => ({...prev, [templateType]: templateId}))
    closeBrowser()
  }
  const searchPlaceholder = `Search all ${searchableCount} templates`

  return (
    <div className='flex h-dvh flex-col bg-surface-card text-fg-primary'>
      <NewActivityHeader
        query={searchQuery}
        onQueryChange={setSearchQuery}
        onOpenSearch={() => {
          setBrowseType(type)
          setIsSearchFocused(true)
        }}
        onCloseSearch={closeBrowser}
        searchPlaceholder={searchPlaceholder}
        className={cn(isBrowsing && 'hidden md:flex')}
      />
      <div className='flex min-h-0 flex-1'>
        <MeetingTypeList
          selectedType={type}
          onSelectType={(nextType) => {
            setType(nextType)
            closeBrowser()
          }}
          className={cn(isBrowsing && 'hidden md:flex')}
        />
        {isBrowsing ? (
          <TemplateBrowser
            type={browseType ?? type}
            templatesRef={templates}
            favoriteIds={favoriteTemplates.map(({id}) => id)}
            query={searchQuery}
            onQueryChange={setSearchQuery}
            isSearchFocused={isSearchFocused}
            searchPlaceholder={searchPlaceholder}
            onPickTemplate={pickTemplate}
            onClose={closeBrowser}
          />
        ) : (
          <NewActivityPanel
            type={type}
            templatesRef={templates}
            teamsRef={teams}
            pickedTemplateId={picks[type]}
            onPickTemplate={(templateId) => pickTemplate(type, templateId)}
            chosenTeamId={chosenTeamId}
            onChooseTeam={setChosenTeamId}
            onBrowseAll={() => setBrowseType(type)}
          />
        )}
      </div>
    </div>
  )
}

export default NewActivityPage
