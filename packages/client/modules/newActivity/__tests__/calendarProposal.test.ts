import dayjs from 'dayjs'
import {parseCalendarProposal, toCalendarSearch} from '../calendarProposal'
import {getDefaultMeetingSlot} from '../meetingCalendarDays'
import resolvePendingMeeting from '../resolvePendingMeeting'

const product = {
  id: 'team1',
  name: 'Product',
  retroSettings: {selectedTemplate: {id: 'startStopContinue', name: 'Start, Stop, Continue'}},
  pokerSettings: {},
  teamPromptSettings: {}
}

describe('calendar proposal links', () => {
  it('reads back the meeting a link was made for, at the same instant', () => {
    const proposal = {
      type: 'retrospective' as const,
      templateId: 'fourLs',
      teamIds: ['team1', 'team2'],
      start: dayjs('2026-12-17T14:00:00-08:00'),
      repeat: 'biweekly' as const
    }
    const link = `?${new URLSearchParams(toCalendarSearch(proposal))}`
    const parsed = parseCalendarProposal(link)
    expect({...parsed, start: parsed?.start?.valueOf()}).toEqual({
      ...proposal,
      start: proposal.start.valueOf()
    })
  })

  it('ignores what it does not recognize', () => {
    expect(parseCalendarProposal('?type=standup')).toBeNull()
    expect(parseCalendarProposal('?type=poker&start=soon&repeat=hourly')).toEqual({
      type: 'poker',
      templateId: null,
      teamIds: [],
      start: null,
      repeat: null
    })
  })

  it('falls back to a team and template of the viewer’s own, and says so', () => {
    const now = dayjs('2026-12-16T20:00:00Z')
    const proposal = parseCalendarProposal(
      '?type=retrospective&templateId=private&teamIds=strangers&start=2026-12-01T17:00:00Z&repeat=weekly'
    )!
    const pending = resolvePendingMeeting(proposal, [product], 'team1', null, now)
    expect(pending).toMatchObject({
      teamId: 'team1',
      templateId: 'startStopContinue',
      healthTeamIds: ['team1'],
      repeat: 'weekly',
      notices: [
        'This link was made for a team you’re not on, so it’s for Product.',
        'You can’t see the template this link names, so it uses Start, Stop, Continue.'
      ]
    })
    expect(pending?.start.isAfter(now)).toBe(true)
  })

  it('moves a start that lands on a weekend where the viewer is', () => {
    const now = dayjs('2026-12-16T20:00:00Z')
    const saturday = dayjs('2026-12-19T10:00:00')
    const proposal = {
      type: 'retrospective' as const,
      templateId: null,
      teamIds: [],
      start: saturday,
      repeat: null
    }
    const pending = resolvePendingMeeting(proposal, [product], 'team1', null, now)
    expect(pending?.start.toISOString()).toBe(getDefaultMeetingSlot(now).toISOString())
  })

  it('uses the linked template when the viewer can see it', () => {
    const now = dayjs('2026-12-16T20:00:00Z')
    const proposal = parseCalendarProposal(
      '?type=retrospective&templateId=fourLs&teamIds=team1&start=2026-12-17T17:00:00Z'
    )!
    const fourLs = {id: 'fourLs', name: '4 Ls', type: 'retrospective' as const}
    const pending = resolvePendingMeeting(proposal, [product], 'team1', fourLs, now)
    expect(pending).toMatchObject({templateId: 'fourLs', templateName: '4 Ls', notices: []})
    expect(pending?.start.toISOString()).toBe('2026-12-17T17:00:00.000Z')
  })
})
