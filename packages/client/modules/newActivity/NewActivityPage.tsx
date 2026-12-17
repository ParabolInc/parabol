import {useLocation} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {useFragment} from 'react-relay'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import type {NewActivityPage_viewer$key} from '../../__generated__/NewActivityPage_viewer.graphql'
import useBreakpoint from '../../hooks/useBreakpoint'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import {cn} from '../../ui/cn'
import isTempId from '../../utils/relay/isTempId'
import MeetingTypeList from './MeetingTypeList'
import NewActivityHeader from './NewActivityHeader'
import NewActivityPanel from './NewActivityPanel'
import {parseNewActivitySearch} from './newActivitySearch'
import TemplateBrowser from './TemplateBrowser'
import TemplateEditorRoot from './TemplateEditorRoot'
import useScheduleView from './useScheduleView'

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
              id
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
  useDocumentTitle('New Activity | Parabol', 'New Activity')
  // a media query rather than CSS, so the demo's timers don't run where it isn't shown
  const isWide = useBreakpoint(1280)
  const {preferredTeamId, favoriteTemplates, teams, availableTemplates} = viewer
  const {searchStr} = useLocation()
  // a schedule link names the meeting it was placing; anything it names that the viewer can't
  // pick falls back to their own
  const [link] = useState(() => parseNewActivitySearch(searchStr))
  const schedule = useScheduleView()
  const [type, setType] = useState<MeetingTypeEnum>(
    () =>
      link.type ?? teams.find(({id}) => id === preferredTeamId)?.lastMeetingType ?? 'retrospective'
  )
  // a pick stays local until Start, so looking around never changes a team's template
  const [picks, setPicks] = useState<Partial<Record<MeetingTypeEnum, string>>>(() =>
    link.type && link.templateId ? {[link.type]: link.templateId} : {}
  )
  const [chosenTeamId, setChosenTeamId] = useState(
    () => link.teamIds.find((teamId) => teams.some(({id}) => id === teamId)) ?? preferredTeamId
  )
  const [browseType, setBrowseType] = useState<MeetingTypeEnum | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [isSearchFocused, setIsSearchFocused] = useState(false)
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null)
  // a template being created shows once the server confirms it, with every field the page reads
  const templates = availableTemplates.edges.map(({node}) => node).filter(({id}) => !isTempId(id))
  const searchableCount = templates.filter((template) => template.type !== 'action').length
  const isBrowsing = browseType !== null || searchQuery.trim().length > 0
  // on a phone the browser, the editor and the calendar take the whole screen
  const isTakeover = isBrowsing || editingTemplateId !== null || schedule.isScheduling
  const closeEditor = () => setEditingTemplateId(null)
  const closeBrowser = () => {
    closeEditor()
    setBrowseType(null)
    setSearchQuery('')
    setIsSearchFocused(false)
  }
  const selectType = (nextType: MeetingTypeEnum) => {
    setType(nextType)
    closeBrowser()
  }
  const pickTemplate = (templateType: MeetingTypeEnum, templateId: string) => {
    setType(templateType)
    setPicks((prev) => ({...prev, [templateType]: templateId}))
    closeBrowser()
  }
  const searchPlaceholder = `Search all ${searchableCount} templates`

  const editor = editingTemplateId && (
    <TemplateEditorRoot
      templateId={editingTemplateId}
      onDone={closeEditor}
      onDeleted={() => {
        setPicks((prev) => ({...prev, [type]: undefined}))
        closeEditor()
      }}
    />
  )
  const browser = isBrowsing && (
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
  )

  return (
    <div className='flex h-dvh flex-col bg-surface-card text-fg-primary'>
      <NewActivityHeader
        query={searchQuery}
        onQueryChange={(query) => {
          closeEditor()
          setSearchQuery(query)
        }}
        onOpenSearch={() => {
          setBrowseType(type)
          setIsSearchFocused(true)
        }}
        onCloseSearch={closeBrowser}
        searchPlaceholder={searchPlaceholder}
        onBack={editingTemplateId ? closeEditor : undefined}
        className={cn(isTakeover && 'hidden md:flex')}
      />
      <div className='flex min-h-0 flex-1'>
        <MeetingTypeList
          selectedType={type}
          onSelectType={selectType}
          className={cn(isTakeover && 'hidden md:flex')}
        />
        <NewActivityPanel
          type={type}
          templatesRef={templates}
          teamsRef={teams}
          onSelectType={selectType}
          pickedTemplateId={picks[type]}
          onPickTemplate={(templateId) => pickTemplate(type, templateId)}
          chosenTeamId={chosenTeamId}
          onChooseTeam={setChosenTeamId}
          onBrowseAll={() => setBrowseType(type)}
          onEditTemplate={setEditingTemplateId}
          favoriteIds={favoriteTemplates.map(({id}) => id)}
          link={link}
          isScheduling={schedule.isScheduling}
          onToggleSchedule={schedule.toggle}
          onCloseSchedule={schedule.close}
          editor={editor}
          browser={browser}
          isWide={isWide}
        />
      </div>
    </div>
  )
}

export default NewActivityPage
