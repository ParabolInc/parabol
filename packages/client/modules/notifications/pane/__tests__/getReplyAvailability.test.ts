import getReplyAvailability, {
  type ReplyAvailability,
  type ReplyAvailabilityInput
} from '../getReplyAvailability'

const memberOfRunningRetro: ReplyAvailabilityInput = {
  meetingType: 'retrospective',
  endedAt: null,
  isViewerInMeeting: true,
  isCommentActive: true,
  isAnswerShared: true
}
const memberOfRunningStandup: ReplyAvailabilityInput = {
  ...memberOfRunningRetro,
  meetingType: 'teamPrompt'
}
const endedAt = '2026-12-06T09:00:00'

interface AvailabilityRow {
  rowName: string
  inputs: ReplyAvailabilityInput[]
  availability: ReplyAvailability
}

test.each<AvailabilityRow>([
  {
    rowName: 'a member of a running meeting can reply',
    inputs: [memberOfRunningRetro],
    availability: 'open'
  },
  {
    rowName: "a teammate who hasn't joined a running meeting can't yet",
    inputs: [{...memberOfRunningRetro, isViewerInMeeting: false}],
    availability: 'notInMeeting'
  },
  {
    rowName: 'nobody replies in a retro, check-in or poker that ended',
    inputs: (['retrospective', 'action', 'poker'] as const).flatMap((meetingType) =>
      [true, false].map((isViewerInMeeting) => ({
        ...memberOfRunningRetro,
        meetingType,
        endedAt,
        isViewerInMeeting
      }))
    ),
    availability: 'meetingEnded'
  },
  {
    rowName: 'a member keeps replying in a standup or Team Health that ended',
    inputs: (['teamPrompt', 'teamHealth'] as const).map((meetingType) => ({
      ...memberOfRunningRetro,
      meetingType,
      endedAt
    })),
    availability: 'open'
  },
  {
    rowName: "a non-member can't reply once a standup ended",
    inputs: [{...memberOfRunningStandup, endedAt, isViewerInMeeting: false}],
    availability: 'meetingEnded'
  },
  {
    rowName: 'a deleted comment takes no reply, before anything else',
    inputs: [
      {...memberOfRunningRetro, isCommentActive: false},
      {...memberOfRunningRetro, isCommentActive: false, isViewerInMeeting: false},
      {...memberOfRunningRetro, isCommentActive: false, endedAt},
      {...memberOfRunningStandup, isCommentActive: false, endedAt, isViewerInMeeting: false}
    ],
    availability: 'gone'
  },
  {
    rowName: 'an answer no longer shared takes no reply',
    inputs: [
      {...memberOfRunningStandup, isAnswerShared: false},
      {...memberOfRunningStandup, isAnswerShared: false, isViewerInMeeting: false},
      {...memberOfRunningStandup, isAnswerShared: false, endedAt, isViewerInMeeting: false}
    ],
    availability: 'gone'
  }
])('$rowName', ({inputs, availability}) => {
  expect(inputs.map((input) => getReplyAvailability(input))).toEqual(inputs.map(() => availability))
})
