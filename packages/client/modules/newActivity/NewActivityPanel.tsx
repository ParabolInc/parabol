import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {useFragment} from 'react-relay'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import type {NewActivityPanel_teams$key} from '../../__generated__/NewActivityPanel_teams.graphql'
import type {NewActivityPanel_templates$key} from '../../__generated__/NewActivityPanel_templates.graphql'
import StyledLink from '../../components/StyledLink'
import sortByTier from '../../utils/sortByTier'
import FEATURED_TEMPLATE_IDS from './featuredTemplateIds'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'
import NewActivitySettings from './NewActivitySettings'
import NewActivityStartBar from './NewActivityStartBar'
import TeamHealthStartBar from './TeamHealthStartBar'
import TemplateGroups from './TemplateGroups'
import TemplatePicture from './TemplatePicture'
import {
  getDefaultTemplate,
  getHealthTeamIds,
  getRunningTeam,
  getTemplateTeams
} from './templateSelection'

interface Props {
  type: MeetingTypeEnum
  templatesRef: NewActivityPanel_templates$key
  teamsRef: NewActivityPanel_teams$key
  pickedTemplateId: string | undefined
  onPickTemplate: (templateId: string) => void
  chosenTeamId: string | null | undefined
  onChooseTeam: (teamId: string) => void
  onBrowseAll: () => void
}

const NewActivityPanel = (props: Props) => {
  const {type, templatesRef, teamsRef, pickedTemplateId, onPickTemplate, chosenTeamId} = props
  const templates = useFragment(
    graphql`
      fragment NewActivityPanel_templates on MeetingTemplate @relay(plural: true) {
        id
        type
        scope
        teamId
        orgId
        ...TemplatePicture_template
        ...TemplateGroups_templates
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

  return (
    <div className='flex min-w-0 flex-1 flex-col'>
      <div className='min-h-0 flex-1 overflow-y-auto px-4 py-5 md:px-8 md:py-6'>
        <h2 className='m-0 font-semibold text-xl leading-7'>{name}</h2>
        <p className='m-0 mt-1 text-fg-secondary text-sm'>{line}</p>
        <div className='mt-5 flex flex-wrap gap-x-10 gap-y-6'>
          <section className='flex min-w-0 max-w-[440px] flex-[1_1_300px] flex-col gap-3'>
            {pickedTemplate && <TemplatePicture templateRef={pickedTemplate} />}
            {type === 'action' ? (
              <p className='m-0 text-fg-secondary text-sm leading-6'>
                Team Check-in runs the same way every week: an icebreaker, Solo Updates and the Team
                Agenda.
              </p>
            ) : (
              <TemplateGroups
                type={type}
                templatesRef={typeTemplates}
                pickedTemplateId={pickedTemplate?.id}
                onPickTemplate={onPickTemplate}
                onBrowseAll={props.onBrowseAll}
              />
            )}
          </section>
          <section className='flex min-w-0 max-w-[440px] flex-[1_1_280px] flex-col gap-3'>
            {runningTeam ? (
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
            )}
          </section>
        </div>
      </div>
      {runningTeam && type === 'teamHealth' && pickedTemplate && (
        <TeamHealthStartBar
          teamsRef={teams}
          teamIds={healthTeamIds}
          templateId={pickedTemplate.id}
        />
      )}
      {runningTeam && type !== 'teamHealth' && (
        <NewActivityStartBar
          type={type}
          teamRef={runningTeam}
          templateId={pickedTemplate?.id}
          teamTemplateId={teamTemplateIdOf(runningTeam)}
        />
      )}
    </div>
  )
}

export default NewActivityPanel
