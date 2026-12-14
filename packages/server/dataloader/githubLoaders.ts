import {selectGitHubAuth} from '../postgres/select'
import type {GitHubAuth} from '../postgres/types'
import NullableDataLoader from './NullableDataLoader'
import type RootDataLoader from './RootDataLoader'
import type {RegisterDependsOn} from './RootDataLoader'

export const githubAuth = (parent: RootDataLoader, dependsOn: RegisterDependsOn) => {
  dependsOn('integrations')
  return new NullableDataLoader<{teamId: string; userId: string}, GitHubAuth | null, string>(
    async (keys) => {
      const rows = await selectGitHubAuth(
        keys.map(({teamId}) => teamId),
        keys.map(({userId}) => userId)
      ).execute()
      return keys.map(
        (key) =>
          rows.find(({teamId, userId}) => key.teamId === teamId && key.userId === userId) ?? null
      )
    },
    {...parent.dataLoaderOptions, cacheKeyFn: ({teamId, userId}) => `${userId}:${teamId}`}
  )
}
