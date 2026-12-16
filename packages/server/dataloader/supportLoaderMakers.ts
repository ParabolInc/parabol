import DataLoader from 'dataloader'
import getKysely from '../postgres/getKysely'
import {selectSupportThreadMembers} from '../postgres/select'
import type {SupportThread, SupportThreadMember} from '../postgres/types'
import getSupportInboxCounts, {type SupportInboxCounts} from '../support/getSupportInboxCounts'
import type RootDataLoader from './RootDataLoader'
import type {RegisterDependsOn} from './RootDataLoader'

export const supportThreadMembersByThreadId = (
  parent: RootDataLoader,
  dependsOn: RegisterDependsOn
) => {
  dependsOn('supportThreads')
  return new DataLoader<number, SupportThreadMember[], number>(
    async (threadIds) => {
      const members = await selectSupportThreadMembers()
        .where('threadId', 'in', threadIds)
        .orderBy('createdAt')
        .orderBy('userId')
        .execute()
      return threadIds.map((threadId) => members.filter((member) => member.threadId === threadId))
    },
    {
      ...parent.dataLoaderOptions
    }
  )
}

export const supportThreadsByUserId = (parent: RootDataLoader, dependsOn: RegisterDependsOn) => {
  dependsOn('supportThreads')
  return new DataLoader<string, SupportThread[], string>(
    async (userIds) => {
      const rows = await getKysely()
        .selectFrom('SupportThread')
        .innerJoin('SupportThreadMember', 'SupportThreadMember.threadId', 'SupportThread.id')
        .selectAll('SupportThread')
        .select('SupportThreadMember.userId as memberId')
        .where('SupportThreadMember.userId', 'in', userIds)
        .where('SupportThreadMember.isStaff', '=', false)
        .orderBy('SupportThread.lastMessageAt', 'desc')
        .orderBy('SupportThread.id', 'desc')
        .execute()
      const memberThreads = rows.map(({memberId, ...thread}) => ({memberId, thread}))
      const supportThreads = parent.get('supportThreads')
      memberThreads.forEach(({thread}) => {
        supportThreads.clear(thread.id).prime(thread.id, thread)
      })
      return userIds.map((userId) =>
        memberThreads.filter(({memberId}) => memberId === userId).map(({thread}) => thread)
      )
    },
    {
      ...parent.dataLoaderOptions
    }
  )
}

export const supportInboxCounts = (parent: RootDataLoader, dependsOn: RegisterDependsOn) => {
  dependsOn('supportThreads')
  return new DataLoader<'all', SupportInboxCounts, string>(
    async (keys) => {
      const counts = await getSupportInboxCounts()
      return keys.map(() => counts)
    },
    {
      ...parent.dataLoaderOptions
    }
  )
}
