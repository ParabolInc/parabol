import DataLoader from 'dataloader'
import getKysely from '../postgres/getKysely'
import type {Poll, PollOption} from '../postgres/types'
import NullableDataLoader from './NullableDataLoader'
import type RootDataLoader from './RootDataLoader'

export const pollOptions = (parent: RootDataLoader) => {
  return new DataLoader<number, PollOption[], string>(
    async (pollIds) => {
      const rows = await getKysely()
        .selectFrom('PollOption')
        .selectAll()
        .where('pollId', 'in', pollIds)
        .where('title', 'is not', null)
        .orderBy('id')
        .execute()
      return pollIds.map((pollId) => rows.filter((row) => row.pollId === pollId))
    },
    {
      ...parent.dataLoaderOptions
    }
  )
}

export const polls = (parent: RootDataLoader) => {
  return new NullableDataLoader<number, Poll, string>(
    async (pollIds) => {
      const rows = await getKysely()
        .selectFrom('Poll')
        .selectAll()
        .where('id', 'in', pollIds)
        .execute()
      return pollIds.map((pollId) => rows.find((row) => row.id === pollId))
    },
    {
      ...parent.dataLoaderOptions
    }
  )
}

export const pollsByMeetingId = (parent: RootDataLoader) => {
  return new DataLoader<string, Poll[], string>(
    async (meetingIds) => {
      const rows = await getKysely()
        .selectFrom('Poll')
        .selectAll()
        .where('meetingId', 'in', meetingIds)
        .orderBy('id')
        .execute()
      return meetingIds.map((meetingId) => rows.filter((row) => row.meetingId === meetingId))
    },
    {
      ...parent.dataLoaderOptions
    }
  )
}

export const pollsByDiscussionId = (parent: RootDataLoader) => {
  return new DataLoader<string, Poll[], string>(
    async (discussionIds) => {
      const rows = await getKysely()
        .selectFrom('Poll')
        .selectAll()
        .where('discussionId', 'in', discussionIds)
        .execute()
      return discussionIds.map((discussionId) =>
        rows.filter((row) => row.discussionId === discussionId)
      )
    },
    {
      ...parent.dataLoaderOptions
    }
  )
}
