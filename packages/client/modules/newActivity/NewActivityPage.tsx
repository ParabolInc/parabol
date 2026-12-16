import {useLocation, useNavigate} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {useFragment} from 'react-relay'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import type {NewActivityPage_viewer$key} from '../../__generated__/NewActivityPage_viewer.graphql'
import useBreakpoint from '../../hooks/useBreakpoint'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import {cn} from '../../ui/cn'
import isTempId from '../../utils/relay/isTempId'
import {type CalendarProposal, parseLibrarySeed, toCalendarSearch} from './calendarProposal'
import MeetingTypeList from './MeetingTypeList'
import NewActivityHeader from './NewActivityHeader'
import NewActivityPanel from './NewActivityPanel'
import TemplateBrowser from './TemplateBrowser'
import TemplateEditorRoot from './TemplateEditorRoot'
import {getLastDemoPlayback} from './useDemoPlayback'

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
  const navigate = useNavigate()
  const location = useLocation()
  // Back from the calendar returns to the entry this page left, with what it showed; a calendar
  // link's own way back carries the type, template and team it was scheduling
  const [returnSnapshot] = useState(() => location.state.newActivity ?? null)
  const [seed] = useState(() => parseLibrarySeed(location.searchStr))
  const [type, setType] = useState<MeetingTypeEnum>(
    () =>
      returnSnapshot?.type ??
      seed.type ??
      teams.find(({id}) => id === preferredTeamId)?.lastMeetingType ??
      'retrospective'
  )
  // a pick stays local until Start, so looking around never changes a team's template
  const [picks, setPicks] = useState<Partial<Record<MeetingTypeEnum, string>>>(
    () =>
      returnSnapshot?.picks ?? (seed.type && seed.templateId ? {[seed.type]: seed.templateId} : {})
  )
  const [chosenTeamId, setChosenTeamId] = useState(
    () =>
      [returnSnapshot?.teamId, seed.teamId].find((teamId) => teams.some(({id}) => id === teamId)) ??
      preferredTeamId
  )
  const [browseType, setBrowseType] = useState<MeetingTypeEnum | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [isSearchFocused, setIsSearchFocused] = useState(false)
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null)
  // a template being created shows once the server confirms it, with every field the page reads
  const templates = availableTemplates.edges.map(({node}) => node).filter(({id}) => !isTempId(id))
  const searchableCount = templates.filter((template) => template.type !== 'action').length
  const isBrowsing = browseType !== null || searchQuery.trim().length > 0
  // on a phone the browser and the editor take the whole screen
  const isTakeover = isBrowsing || editingTemplateId !== null
  const closeEditor = () => setEditingTemplateId(null)
  const closeBrowser = () => {
    closeEditor()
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

  const openCalendar = async (href: string) => {
    const snapshot = {type, picks, teamId: chosenTeamId, playback: getLastDemoPlayback()}
    await navigate({
      href: location.href,
      replace: true,
      resetScroll: false,
      state: (prev) => ({...prev, newActivity: snapshot})
    })
    const calendarPicks = {type, templateId: picks[type] ?? null, teamId: chosenTeamId ?? null}
    navigate({href, state: {fromNewActivity: true, calendarPicks}})
  }
  const openSchedule = (proposal: CalendarProposal) =>
    openCalendar(`/calendar?${new URLSearchParams(toCalendarSearch(proposal))}`)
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
        onOpenCalendar={isWide && !editingTemplateId ? () => openCalendar('/calendar') : undefined}
        className={cn(isTakeover && 'hidden md:flex')}
      />
      <div className='flex min-h-0 flex-1'>
        <MeetingTypeList
          selectedType={type}
          onSelectType={(nextType) => {
            setType(nextType)
            closeBrowser()
          }}
          className={cn(isTakeover && 'hidden md:flex')}
        />
        <NewActivityPanel
          type={type}
          templatesRef={templates}
          teamsRef={teams}
          pickedTemplateId={picks[type]}
          onPickTemplate={(templateId) => pickTemplate(type, templateId)}
          chosenTeamId={chosenTeamId}
          onChooseTeam={setChosenTeamId}
          onBrowseAll={() => setBrowseType(type)}
          onEditTemplate={setEditingTemplateId}
          favoriteIds={favoriteTemplates.map(({id}) => id)}
          onOpenSchedule={openSchedule}
          editor={editor}
          browser={browser}
          isWide={isWide}
          demoResumeFrom={returnSnapshot?.playback ?? null}
        />
      </div>
    </div>
  )
}

export default NewActivityPage
