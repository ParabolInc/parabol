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
  now: Dayjs
) => {
  const {searchStr} = useLocation()
  const navigate = useNavigate()
  const proposal = parseCalendarProposal(searchStr)
  const pending =
    proposal && proposedTemplate !== undefined
      ? resolvePendingMeeting(proposal, teams, preferredTeamId, proposedTemplate, now)
      : null
  const propose = (changes: Partial<CalendarProposal>) => {
    if (!proposal) return
    const next = {...proposal, start: pending?.start ?? proposal.start, ...changes}
    navigate({href: `/calendar?${new URLSearchParams(toCalendarSearch(next))}`, replace: true})
  }
  const cancelProposal = () => navigate({to: '/calendar', replace: true})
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
  return {proposal, pending, propose, cancelProposal, librarySearch}
}

export default useCalendarProposal
