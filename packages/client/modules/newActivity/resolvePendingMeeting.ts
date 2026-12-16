import type {Dayjs} from 'dayjs'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import type {CalendarProposal} from './calendarProposal'
import {getDefaultMeetingSlot} from './meetingCalendarDays'
import type {PendingMeeting} from './pendingMeeting'

interface SelectedTemplate {
  readonly selectedTemplate?: {readonly id: string; readonly name: string} | null
}

export interface ProposalTeam {
  readonly id: string
  readonly name: string
  readonly retroSettings: SelectedTemplate
  readonly pokerSettings: SelectedTemplate
  readonly teamPromptSettings: SelectedTemplate
}

interface ProposedTemplate {
  readonly id: string
  readonly name: string
  readonly type: MeetingTypeEnum
}

export const getTeamTemplate = (team: ProposalTeam, type: MeetingTypeEnum) =>
  type === 'retrospective'
    ? team.retroSettings.selectedTemplate
    : type === 'poker'
      ? team.pokerSettings.selectedTemplate
      : type === 'teamPrompt'
        ? team.teamPromptSettings.selectedTemplate
        : null

export const getTeamTemplates = (team: ProposalTeam) =>
  (['retrospective', 'poker', 'teamPrompt'] as const).flatMap((type) => {
    const template = getTeamTemplate(team, type)
    return template ? [{id: template.id, name: template.name, type}] : []
  })

// the calendar has no weekend columns, so a start that has passed or lands on a weekend here (a
// Friday evening in one zone is Saturday in another) moves to the next open slot
export const resolveProposalStart = (start: Dayjs | null, now: Dayjs) =>
  start?.isAfter(now) && start.day() !== 0 && start.day() !== 6 ? start : getDefaultMeetingSlot(now)

const resolvePendingMeeting = (
  proposal: CalendarProposal,
  teams: readonly ProposalTeam[],
  preferredTeamId: string | null | undefined,
  proposedTemplate: ProposedTemplate | null,
  now: Dayjs
): PendingMeeting | null => {
  const {type, templateId, teamIds, start, repeat} = proposal
  const proposedTeam = teams.find(({id}) => id === teamIds[0])
  const team = proposedTeam ?? teams.find(({id}) => id === preferredTeamId) ?? teams[0]
  if (!team) return null
  const teamTemplate = getTeamTemplate(team, type)
  const linkedTemplate = proposedTemplate?.type === type ? proposedTemplate : null
  const template = linkedTemplate ?? teamTemplate ?? null
  const notices = [
    ...(teamIds[0] && !proposedTeam
      ? [`This link was made for a team you’re not on, so it’s for ${team.name}.`]
      : []),
    ...(templateId && !linkedTemplate && template
      ? [`You can’t see the template this link names, so it uses ${template.name}.`]
      : [])
  ]
  const healthTeamIds = teamIds.filter((teamId) => teams.some(({id}) => id === teamId))
  return {
    type,
    templateId: template?.id,
    templateName: template?.name,
    teamId: team.id,
    teamTemplateId: teamTemplate?.id,
    healthTeamIds: healthTeamIds.length > 0 ? healthTeamIds : [team.id],
    start: resolveProposalStart(start, now),
    repeat,
    notices
  }
}

export default resolvePendingMeeting
