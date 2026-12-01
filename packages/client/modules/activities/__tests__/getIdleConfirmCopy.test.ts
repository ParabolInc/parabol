import type {MeetingTypeEnum} from '~/__generated__/MeetingCard_meeting.graphql'
import getIdleConfirmCopy, {
  getIdleEndedMessage,
  getIdleEndingLabel,
  type IdleConfirmMeeting
} from '../getIdleConfirmCopy'
import {checkInPhases, phase, retroPhases, stageIdsBeforeAgenda} from './idleMeetingFixtures'

const checkIn = (
  name: string,
  teamName: string,
  facilitatorStageId: string,
  completedStageIds: string[]
): IdleConfirmMeeting => ({
  name,
  team: {name: teamName},
  meetingType: 'action',
  facilitatorStageId,
  phases: checkInPhases(completedStageIds)
})
const retro = (
  name: string,
  teamName: string,
  hasReviewPastTasks: boolean
): IdleConfirmMeeting => ({
  name,
  team: {name: teamName},
  meetingType: 'retrospective',
  facilitatorStageId: 'topic1',
  phases: retroPhases(hasReviewPastTasks)
})
const poker = (name: string): IdleConfirmMeeting => ({
  name,
  team: {name: 'C Team'},
  meetingType: 'poker',
  facilitatorStageId: 'scope',
  phases: [phase('SCOPE', ['scope'], [])]
})

const sentenceForMany = 'Each one closes for its team and sends its summary. You can’t undo this.'

test('asks once, in the board’s words, for one meeting', () => {
  expect(getIdleConfirmCopy([poker('Sprint Poker #9')])).toEqual({
    title: 'End 1 meeting?',
    lines: ['It closes for its team and sends its summary. You can’t undo this.'],
    yesLabel: 'Yes, end 1 meeting'
  })
})

test('asks once for several meetings', () => {
  expect(getIdleConfirmCopy([poker('A'), poker('B'), poker('C')])).toEqual({
    title: 'End 3 meetings?',
    lines: [sentenceForMany],
    yesLabel: 'Yes, end 3 meetings'
  })
})

test('names the one picked check-in that clears its agenda, as the board does', () => {
  const {lines} = getIdleConfirmCopy([
    poker('Q3 estimation'),
    checkIn('Platform Check-in', 'Platform', 'agenda1', stageIdsBeforeAgenda)
  ])
  expect(lines).toEqual([
    sentenceForMany,
    'Platform Check-in also clears Platform’s agenda and archives its done tasks.'
  ])
})

test('counts several picked check-ins that clear their agendas', () => {
  const {lines} = getIdleConfirmCopy([
    checkIn('Platform Check-in', 'Platform', 'agenda1', stageIdsBeforeAgenda),
    checkIn('Demo Check-in', 'Demo', 'lastCall', [...stageIdsBeforeAgenda, 'agenda1'])
  ])
  expect(lines[1]).toBe('2 check-ins also clear their teams’ agendas and archive their done tasks.')
})

test('names one picked retro that archives done tasks, and counts several', () => {
  expect(getIdleConfirmCopy([retro('Retro #40', 'C Team', true)]).lines[1]).toBe(
    'Retro #40 also archives C Team’s done tasks.'
  )
  expect(
    getIdleConfirmCopy([
      retro('Retro #40', 'C Team', true),
      retro('Onboarding Retro', 'Demo', true)
    ]).lines[1]
  ).toBe('2 retros also archive their teams’ done tasks.')
})

test('puts the check-in line before the retro line', () => {
  const {lines} = getIdleConfirmCopy([
    retro('Retro #40', 'C Team', true),
    checkIn('Platform Check-in', 'Platform', 'agenda1', stageIdsBeforeAgenda)
  ])
  expect(lines.slice(1)).toEqual([
    'Platform Check-in also clears Platform’s agenda and archives its done tasks.',
    'Retro #40 also archives C Team’s done tasks.'
  ])
})

test('adds no line for a check-in ended before its agenda, a plain retro, or a type this bundle does not know', () => {
  const unknownMeeting = {
    ...poker('Brainstorm'),
    meetingType: 'brainstorm' as string as MeetingTypeEnum
  }
  const {lines} = getIdleConfirmCopy([
    checkIn('Demo Check-in', 'Demo', 'update1', ['icebreaker']),
    retro('Retro #12', 'Platform', false),
    unknownMeeting
  ])
  expect(lines).toEqual([sentenceForMany])
})

test('still adds the line for a check-in whose facilitator went back to Solo Updates', () => {
  const {lines} = getIdleConfirmCopy([
    checkIn('Platform Check-in', 'Platform', 'update1', [...stageIdsBeforeAgenda, 'agenda1'])
  ])
  expect(lines[1]).toBe(
    'Platform Check-in also clears Platform’s agenda and archives its done tasks.'
  )
})

test('counts the meeting in progress from 1, and says nothing else', () => {
  expect(getIdleEndingLabel(0, 10)).toBe('Ending 1 of 10…')
  expect(getIdleEndingLabel(2, 10)).toBe('Ending 3 of 10…')
})

test('says how many ended once the run is over, and says plainly when none did', () => {
  expect(getIdleEndedMessage(10, 10)).toBe('Ended 10 idle meetings.')
  expect(getIdleEndedMessage(1, 1)).toBe('Ended 1 idle meeting.')
  expect(getIdleEndedMessage(9, 10)).toBe('Ended 9 of 10 idle meetings.')
  expect(getIdleEndedMessage(0, 3)).toBe('Couldn’t end 3 idle meetings.')
  expect(getIdleEndedMessage(0, 1)).toBe('Couldn’t end 1 idle meeting.')
})
