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
import FEATURED_TEMPLATE_IDS from './featuredTemplateIds'
import {getMeetingPickers} from './meetingPickers'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'
import NarrowActivityLayout from './NarrowActivityLayout'
import NewActivityCalendarRoot from './NewActivityCalendarRoot'
import NewActivitySettings from './NewActivitySettings'
import NewActivityStartBar from './NewActivityStartBar'
import type {NewActivitySearch} from './newActivitySearch'
import TeamHealthStartBar from './TeamHealthStartBar'
import TemplateSection from './TemplateSection'
import {
  getDefaultTemplate,
  getHealthTeamIds,
  getRunningTeam,
  getTemplateTeams
} from './templateSelection'
import useMeetingPlacement from './useMeetingPlacement'
import useTemplateActions from './useTemplateActions'
import WideActivityLayout from './WideActivityLayout'

interface Props {
  type: MeetingTypeEnum
  templatesRef: NewActivityPanel_templates$key
  teamsRef: NewActivityPanel_teams$key
  onSelectType: (type: MeetingTypeEnum) => void
  pickedTemplateId: string | undefined
  onPickTemplate: (templateId: string) => void
  chosenTeamId: string | null | undefined
  onChooseTeam: (teamId: string) => void
  onBrowseAll: () => void
  onEditTemplate: (templateId: string) => void
  favoriteIds: readonly string[]
  // what the page was opened with, which a shared schedule link fills in
  link: NewActivitySearch
  // the calendar lies over the demo, and replaces everything below it where there's no demo
  isScheduling: boolean
  onToggleSchedule: () => void
  onCloseSchedule: () => void
  // each lies over the demo from xl, and replaces everything below it. The editor also hides the
  // template column, since nothing there applies while a template is edited
  editor: ReactNode
  browser: ReactNode
  isWide: boolean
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
        ...NewMeetingPopover_team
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
  const [chosenHealthTeamIds, setChosenHealthTeamIds] = useState<string[] | null>(() =>
    props.link.teamIds.length > 0 ? [...props.link.teamIds] : null
  )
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
  const scheduleTeamIds =
    type === 'teamHealth' && healthTeamIds.length > 0
      ? healthTeamIds
      : runningTeam
        ? [runningTeam.id]
        : []
  const placement = useMeetingPlacement(props.link, props.isScheduling, {
    type,
    template: pickedTemplate,
    teamId: runningTeam?.id,
    teamTemplateId: teamTemplateIdOf(runningTeam),
    teamIds: scheduleTeamIds
  })
  const calendar = props.isScheduling && (
    <NewActivityCalendarRoot
      pending={placement.pending}
      teamRef={runningTeam ?? null}
      pickers={getMeetingPickers(
        typeTemplates,
        [
          pickedTemplate?.id,
          teamTemplateIdOf(runningTeam),
          ...props.favoriteIds,
          ...(FEATURED_TEMPLATE_IDS[type] ?? [])
        ],
        templateTeams,
        {
          onTypeChange: props.onSelectType,
          onTemplateChange: onPickTemplate,
          onTeamChange: props.onChooseTeam,
          onBrowseTemplates: props.onBrowseAll
        }
      )}
      onPickSlot={placement.pickSlot}
      onRecurrenceChange={placement.changeRecurrence}
      onCancelPending={placement.cancel}
      onClose={props.onCloseSchedule}
    />
  )
  const startBar =
    runningTeam && type === 'teamHealth' && pickedTemplate ? (
      <TeamHealthStartBar
        teamIds={healthTeamIds}
        templateId={pickedTemplate.id}
        onSchedule={props.onToggleSchedule}
        isScheduling={props.isScheduling}
      />
    ) : runningTeam && type !== 'teamHealth' ? (
      <NewActivityStartBar
        type={type}
        teamRef={runningTeam}
        templateId={pickedTemplate?.id}
        teamTemplateId={teamTemplateIdOf(runningTeam)}
        onSchedule={props.onToggleSchedule}
        isScheduling={props.isScheduling}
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
              cover={browser || (!editor && calendar)}
            />
          }
          templateSection={templateSection}
          settingsSection={settingsSection}
          startBar={startBar}
          isAsideHidden={!!editor}
        />
      ) : (
        editor ||
        browser ||
        calendar || (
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
