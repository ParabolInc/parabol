import {useLocation, useNavigate} from '@tanstack/react-router'
import type {Dayjs} from 'dayjs'
import {useState} from 'react'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import type {CalendarInlineOption} from './CalendarInlineSelect'
import type {CalendarProposal} from './calendarProposal'
import {MEETING_TYPE_ORDER} from './meetingTypeInfo'
import {getRepeatOptions, type PendingMeeting} from './pendingMeeting'
import {getTeamTemplate, type ProposalTeam} from './resolvePendingMeeting'

interface PickerTeam extends ProposalTeam {
  readonly lastMeetingType: MeetingTypeEnum
  readonly viewerTeamMember:
    | {
        readonly integrations: {
          readonly gcal:
            | {readonly cloudProvider: {readonly id: string} | null | undefined}
            | null
            | undefined
        }
      }
    | null
    | undefined
}

interface PickerTemplate {
  readonly id: string
  readonly name: string
  readonly type: MeetingTypeEnum
}

export interface ProposalPickers {
  typeOptions: readonly MeetingTypeEnum[]
  templateOptions: readonly CalendarInlineOption[]
  teamOptions: readonly CalendarInlineOption[]
  onTypeChange: (type: MeetingTypeEnum) => void
  onTemplateChange: (templateId: string) => void
  onTeamChange: (teamId: string) => void
  onBrowseTemplates: () => void
}

type Picks = Pick<CalendarProposal, 'type' | 'templateId' | 'teamIds'>

interface Options {
  teams: readonly PickerTeam[]
  favoriteTemplates: readonly PickerTemplate[]
  preferredTeamId: string | null | undefined
  hiddenTeamIds: ReadonlySet<string>
  proposal: CalendarProposal | null
  pending: PendingMeeting | null
  librarySearch: string
  propose: (changes: Partial<CalendarProposal>) => void
  startProposal: (proposal: CalendarProposal) => void
}

const canSchedule = (team: PickerTeam, type: MeetingTypeEnum) =>
  getRepeatOptions(type, !!team.viewerTeamMember?.integrations.gcal?.cloudProvider).length > 0

const isSamePicks = (picks: Picks, otherPicks: Picks | null) =>
  !!otherPicks &&
  picks.type === otherPicks.type &&
  picks.templateId === otherPicks.templateId &&
  picks.teamIds.join() === otherPicks.teamIds.join()

// What the popover of a meeting being placed can change, and what a click on an empty hour starts:
// whatever was last picked here or in New Activity, else the first team on show and the meeting it
// last ran
const useProposalPickers = (options: Options) => {
  const {teams, favoriteTemplates, preferredTeamId, hiddenTeamIds, proposal, pending} = options
  const {librarySearch, propose, startProposal} = options
  const navigate = useNavigate()
  const libraryPicks = useLocation({select: ({state}) => state.calendarPicks})
  const [lastPicks, setLastPicks] = useState<Picks | null>(null)
  if (proposal && !isSamePicks(proposal, lastPicks)) {
    setLastPicks({type: proposal.type, templateId: proposal.templateId, teamIds: proposal.teamIds})
  }
  const getDefaultPicks = (): Picks | null => {
    if (lastPicks) return lastPicks
    const libraryTeamId = libraryPicks?.teamId
    if (libraryPicks && libraryTeamId && teams.some(({id}) => id === libraryTeamId)) {
      return {
        type: libraryPicks.type,
        templateId: libraryPicks.templateId,
        teamIds: [libraryTeamId]
      }
    }
    const shownTeams = teams.filter(({id}) => !hiddenTeamIds.has(id))
    const team = shownTeams.find(({id}) => id === preferredTeamId) ?? shownTeams[0] ?? teams[0]
    if (!team) return null
    const type = canSchedule(team, team.lastMeetingType) ? team.lastMeetingType : 'retrospective'
    return {type, templateId: null, teamIds: [team.id]}
  }
  const pickSlot = (start: Dayjs) => {
    if (proposal) {
      propose({start})
      return
    }
    const picks = getDefaultPicks()
    if (picks) startProposal({...picks, start, repeat: null})
  }
  const pendingTeam = pending ? teams.find(({id}) => id === pending.teamId) : undefined
  const pickedTemplate =
    pending?.templateId && pending.templateName
      ? {id: pending.templateId, name: pending.templateName}
      : null
  const templates = [
    pickedTemplate,
    pending && pendingTeam ? getTeamTemplate(pendingTeam, pending.type) : null,
    ...favoriteTemplates.filter(({type}) => type === pending?.type)
  ].filter((template): template is {readonly id: string; readonly name: string} => !!template)
  const pickers: ProposalPickers = {
    typeOptions: MEETING_TYPE_ORDER.filter(
      (type) => type === pending?.type || (!!pendingTeam && canSchedule(pendingTeam, type))
    ),
    templateOptions: templates
      .filter(({id}, idx) => templates.findIndex((template) => template.id === id) === idx)
      .map(({id, name}) => ({value: id, label: name})),
    teamOptions: teams.map(({id, name}) => ({value: id, label: name})),
    onTypeChange: (type) => propose({type, templateId: null}),
    onTemplateChange: (templateId) => propose({templateId}),
    onTeamChange: (teamId) => propose({teamIds: [teamId]}),
    onBrowseTemplates: () => navigate({href: `/new-activity${librarySearch}`})
  }
  return {pickSlot, pickers}
}

export default useProposalPickers
