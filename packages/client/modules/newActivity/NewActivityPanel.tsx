import graphql from 'babel-plugin-relay/macro'
import {type ReactNode, useState} from 'react'
import {useFragment} from 'react-relay'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import type {NewActivityPanel_teams$key} from '../../__generated__/NewActivityPanel_teams.graphql'
import type {NewActivityPanel_templates$key} from '../../__generated__/NewActivityPanel_templates.graphql'
import TeamPickerModal from '../../components/ActivityLibrary/TeamPickerModal'
import StyledLink from '../../components/StyledLink'
import sortByTier from '../../utils/sortByTier'
import ActivityDemo from './ActivityDemo'
import type {CalendarProposal} from './calendarProposal'
import FEATURED_TEMPLATE_IDS from './featuredTemplateIds'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'
import NarrowActivityLayout from './NarrowActivityLayout'
import NewActivitySettings from './NewActivitySettings'
import NewActivityStartBar from './NewActivityStartBar'
import type {DemoPlaybackSnapshot} from './newActivitySnapshot'
import TeamHealthStartBar from './TeamHealthStartBar'
import TemplateSection from './TemplateSection'
import {
  getDefaultTemplate,
  getHealthTeamIds,
  getRunningTeam,
  getTemplateTeams
} from './templateSelection'
import useTemplateActions from './useTemplateActions'
import WideActivityLayout from './WideActivityLayout'

interface Props {
  type: MeetingTypeEnum
  templatesRef: NewActivityPanel_templates$key
  teamsRef: NewActivityPanel_teams$key
  pickedTemplateId: string | undefined
  onPickTemplate: (templateId: string) => void
  chosenTeamId: string | null | undefined
  onChooseTeam: (teamId: string) => void
  onBrowseAll: () => void
  onEditTemplate: (templateId: string) => void
  favoriteIds: readonly string[]
  // from xl, Schedule opens the calendar with the meeting in a slot
  onOpenSchedule: (proposal: CalendarProposal) => void
  // each lies over the demo from xl, and replaces everything below it. The editor also hides the
  // template column, since nothing there applies while a template is edited
  editor: ReactNode
  browser: ReactNode
  isWide: boolean
  demoResumeFrom: DemoPlaybackSnapshot | null
}

const NewActivityPanel = (props: Props) => {
  const {type, templatesRef, teamsRef, pickedTemplateId, onPickTemplate, chosenTeamId} = props
  const {editor, browser, isWide} = props
  const templates = useFragment(
    graphql`
      fragment NewActivityPanel_templates on MeetingTemplate @relay(plural: true) {
        id
        name
        type
        scope
        teamId
        orgId
        category
        viewerLowestScope
        ...TemplateSection_templates
        ...ActivityDemo_template
      }
    `,
    templatesRef
  )
  const teams = useFragment(
    graphql`
      fragment NewActivityPanel_teams on Team @relay(plural: true) {
        id
        name
        tier
        orgId
        retroSettings: meetingSettings(meetingType: retrospective) {
          ... on RetrospectiveMeetingSettings {
            selectedTemplateId
          }
        }
        pokerSettings: meetingSettings(meetingType: poker) {
          ... on PokerMeetingSettings {
            selectedTemplateId
          }
        }
        teamPromptSettings: meetingSettings(meetingType: teamPrompt) {
          ... on TeamPromptMeetingSettings {
            selectedTemplateId
          }
        }
        ...NewActivitySettings_teams
        ...NewActivityStartBar_team
        ...TeamHealthStartBar_teams
        ...TeamPickerModal_teams
        ...ActivityDemo_team
      }
    `,
    teamsRef
  )
  const {name, line} = MEETING_TYPE_INFO[type]
  const typeTemplates = templates.filter((template) => template.type === type)
  const teamTemplateIdOf = (team: (typeof teams)[number] | undefined) =>
    type === 'retrospective'
      ? team?.retroSettings.selectedTemplateId
      : type === 'poker'
        ? team?.pokerSettings.selectedTemplateId
        : type === 'teamPrompt'
          ? team?.teamPromptSettings.selectedTemplateId
          : undefined
  const chosenTeam = teams.find(({id}) => id === chosenTeamId) ?? sortByTier(teams)[0]
  const pickedTemplate =
    typeTemplates.find(({id}) => id === pickedTemplateId) ??
    getDefaultTemplate(
      typeTemplates,
      teamTemplateIdOf(chosenTeam),
      FEATURED_TEMPLATE_IDS[type] ?? []
    )
  const templateTeams = getTemplateTeams(teams, pickedTemplate)
  const runningTeam = getRunningTeam(templateTeams, chosenTeam?.id, pickedTemplate)
  // Team Health starts for several teams of one organization at once
  const [chosenHealthTeamIds, setChosenHealthTeamIds] = useState<string[] | null>(null)
  const healthTeamIds = getHealthTeamIds(chosenHealthTeamIds, templateTeams, runningTeam?.id)
  const onToggleHealthTeam = (teamId: string) =>
    setChosenHealthTeamIds(
      healthTeamIds.includes(teamId)
        ? healthTeamIds.filter((id) => id !== teamId)
        : [...healthTeamIds, teamId]
    )

  const actions = useTemplateActions(
    type,
    pickedTemplate,
    runningTeam,
    onPickTemplate,
    props.onEditTemplate
  )

  const templateSection = (
    <TemplateSection
      type={type}
      templatesRef={typeTemplates}
      pickedTemplateId={pickedTemplate?.id}
      onPickTemplate={onPickTemplate}
      onBrowseAll={props.onBrowseAll}
      onEditPickedTemplate={actions.editPickedTemplate}
      onNewTemplate={actions.newTemplate}
    />
  )
  const settingsSection = runningTeam ? (
    <NewActivitySettings
      type={type}
      teamsRef={templateTeams}
      runningTeamId={runningTeam.id}
      onChooseTeam={props.onChooseTeam}
      healthTeamIds={healthTeamIds}
      onToggleHealthTeam={onToggleHealthTeam}
      templateId={pickedTemplate?.id}
      templateScope={pickedTemplate?.scope}
    />
  ) : (
    <div className='flex flex-col gap-1 text-sm'>
      <span className='italic'>You have no teams to start a meeting with!</span>
      <StyledLink to='/newteam'>Create a team</StyledLink>
    </div>
  )
  const openSchedule = () => {
    if (!runningTeam) return
    props.onOpenSchedule({
      type,
      templateId: pickedTemplate?.id ?? null,
      teamIds: type === 'teamHealth' && healthTeamIds.length > 0 ? healthTeamIds : [runningTeam.id],
      start: null,
      repeat: null
    })
  }
  const onSchedule = props.isWide ? openSchedule : undefined
  const startBar =
    runningTeam && type === 'teamHealth' && pickedTemplate ? (
      <TeamHealthStartBar
        teamsRef={teams}
        teamIds={healthTeamIds}
        templateId={pickedTemplate.id}
        onSchedule={onSchedule}
      />
    ) : runningTeam && type !== 'teamHealth' ? (
      <NewActivityStartBar
        type={type}
        teamRef={runningTeam}
        templateId={pickedTemplate?.id}
        teamTemplateId={teamTemplateIdOf(runningTeam)}
        onSchedule={onSchedule}
      />
    ) : null
  return (
    <>
      {isWide ? (
        <WideActivityLayout
          center={
            <ActivityDemo
              type={type}
              templateRef={pickedTemplate ?? null}
              teamRef={runningTeam ?? null}
              onEditTemplate={actions.editPickedTemplate}
              isFavorite={!!pickedTemplate && props.favoriteIds.includes(pickedTemplate.id)}
              editor={editor}
              cover={browser}
              resumeFrom={props.demoResumeFrom}
            />
          }
          templateSection={templateSection}
          settingsSection={settingsSection}
          startBar={startBar}
          isAsideHidden={!!editor}
        />
      ) : (
        editor ||
        browser || (
          <NarrowActivityLayout
            title={name}
            line={line}
            templateSection={templateSection}
            settingsSection={settingsSection}
            startBar={startBar}
          />
        )
      )}
      {actions.isCopyOpen && pickedTemplate && (
        <TeamPickerModal
          teamsRef={teams}
          category={pickedTemplate.category}
          parentTemplateId={pickedTemplate.id}
          preferredTeamId={runningTeam?.id}
          type={type}
          isOpen
          closeModal={actions.closeCopy}
          onCreated={actions.openCopyInEditor}
        />
      )}
    </>
  )
}

export default NewActivityPanel
