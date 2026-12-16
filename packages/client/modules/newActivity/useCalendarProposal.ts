import {useLocation, useNavigate} from '@tanstack/react-router'
import type {Dayjs} from 'dayjs'
import {useEffect} from 'react'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import {type CalendarProposal, parseCalendarProposal, toCalendarSearch} from './calendarProposal'
import resolvePendingMeeting, {type ProposalTeam} from './resolvePendingMeeting'

interface ProposedTemplate {
  readonly id: string
  readonly name: string
  readonly type: MeetingTypeEnum
}

const useCalendarProposal = (
  teams: readonly ProposalTeam[],
  preferredTeamId: string | null | undefined,
  // undefined while the linked template is being looked up
  proposedTemplate: ProposedTemplate | null | undefined,
  now: Dayjs,
  // templates already loaded, so a template picked here doesn't wait on its own query
  knownTemplates: readonly ProposedTemplate[]
) => {
  const {pathname, searchStr} = useLocation()
  const navigate = useNavigate()
  // while a navigation away is pending this reports the next page's URL, whose search isn't a proposal
  const proposal = pathname === '/calendar' ? parseCalendarProposal(searchStr) : null
  const linkedTemplate =
    proposedTemplate !== undefined
      ? proposedTemplate
      : knownTemplates.find(({id}) => id === proposal?.templateId)
  const pending =
    proposal && linkedTemplate !== undefined
      ? resolvePendingMeeting(proposal, teams, preferredTeamId, linkedTemplate, now)
      : null
  const startProposal = (next: CalendarProposal) =>
    navigate({
      href: `/calendar?${new URLSearchParams(toCalendarSearch(next))}`,
      replace: true,
      state: true
    })
  const propose = (changes: Partial<CalendarProposal>) => {
    if (!proposal) return
    startProposal({...proposal, start: pending?.start ?? proposal.start, ...changes})
  }
  const cancelProposal = () => navigate({to: '/calendar', replace: true, state: true})
  // a link without a start, or with one that has passed, gets the slot it's shown in
  const resolvedStart = pending?.start.valueOf()
  useEffect(() => {
    if (!pending || (proposal?.start && proposal.start.isSame(pending.start))) return
    propose({start: pending.start})
  }, [resolvedStart])
  const librarySearch = proposal
    ? `?${new URLSearchParams({
        type: proposal.type,
        ...(pending?.templateId ? {templateId: pending.templateId} : {}),
        ...(pending ? {teamId: pending.teamId} : {})
      })}`
    : ''
  return {proposal, pending, propose, startProposal, cancelProposal, librarySearch}
}

export default useCalendarProposal
