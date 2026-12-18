import type {JSONContent} from '@tiptap/core'
import type {ControlledTransaction, Kysely, QueryCreator} from 'kysely'
import {type NotNull, type SelectQueryBuilder, sql} from 'kysely'
import type {AnyTaskIntegration} from '../../client/shared/types/TaskIntegration'
import type {IcebreakerSpectrum} from '../graphql/public/resolverTypes'
import type {DegradedItem, PageExportPageState} from '../utils/confluence/types'
import getKysely from './getKysely'
import type {
  AutogroupReflectionGroupType,
  IntegrationAuthMetaByService,
  IntegrationSearchQueryJsonByService,
  JiraSearchQuery,
  ReactjiDB,
  TaskTag,
  UserAuthIdentity
} from './types'
import type {TIntegrationProvider} from './types/IntegrationProvider'
import type {AnyMeeting, AnyMeetingMember} from './types/Meeting'
import type {AnyNotification} from './types/Notification'
import type {
  DB,
  Integrationproviderserviceenum,
  Newmeetingphasetypeenum,
  Notificationwayenum
} from './types/pg'

// This type is to allow us to perform a selectAll & then overwrite any column with another type
// e.g. a column might be of type string[] but when calling to_json it will be {id: string}[]
// since string[] && {id: string}[] do not intersect, we can't do this natively within kysely with $assertType
type AssertedQuery<Q, K> = Q extends SelectQueryBuilder<infer T1, infer T2, infer X>
  ? // extending unknown (or any) distributes K to each member of X because extending must evaluate the statement each time
    SelectQueryBuilder<T1, T2, X extends unknown ? K & Omit<X, keyof K> : X>
  : never

export const selectTimelineEvent = () => {
  return getKysely().selectFrom('TimelineEvent').selectAll().$narrowType<
    | {
        type:
          | 'actionComplete'
          | 'POKER_COMPLETE'
          | 'TEAM_PROMPT_COMPLETE'
          | 'TEAM_HEALTH_COMPLETE'
          | 'retroComplete'
        teamId: NotNull
        orgId: NotNull
        meetingId: NotNull
      }
    | {type: 'createdTeam'; teamId: NotNull; orgId: NotNull}
  >()
}

export const selectDiscussion = () => {
  return getKysely().selectFrom('Discussion').selectAll()
}

type IntegrationServiceMeta = {
  [S in Integrationproviderserviceenum]: {
    service: S
    meta: S extends keyof IntegrationAuthMetaByService ? IntegrationAuthMetaByService[S] : null
  }
}[Integrationproviderserviceenum]

export const selectIntegration = () => {
  return getKysely()
    .selectFrom('Integration')
    .select([
      'id',
      'createdAt',
      'updatedAt',
      'userId',
      'providerId',
      'service',
      'providerUserId',
      'accountName',
      'isDefault',
      'isActive',
      'scopes',
      'expiredAt'
    ])
}

/** A login with what it signs in with, for code that already knows which login to use, as a chat tool's channel does */
export const selectIntegrationAuth = () => {
  return getKysely()
    .selectFrom('Integration')
    .select([
      'id',
      'createdAt',
      'updatedAt',
      'userId',
      'providerId',
      'service',
      'providerUserId',
      'accountName',
      'isDefault',
      'isActive',
      'accessToken',
      'refreshToken',
      'accessTokenSecret',
      'scopes',
      'expiresAt',
      'expiredAt',
      'meta'
    ])
    .$narrowType<IntegrationServiceMeta>()
}

/** The login each user works with on each team: the one they assigned to the team, else to its organization, else their default.
 * A team's own or its organization's provider only serves that team or organization. A login whose grant expired keeps its
 * places, so a team stays without a login until it is reconnected, where meta is the team's repo choice when the service has one */
export const selectTeamMemberIntegrationAuth = (
  teamIds: readonly string[],
  userIds: readonly string[]
) => {
  return getKysely()
    .selectFrom((qb) =>
      qb
        .selectFrom('Integration')
        .innerJoin('Team', (join) => join.on('Team.id', 'in', teamIds))
        .innerJoin('IntegrationProvider', 'IntegrationProvider.id', 'Integration.providerId')
        .leftJoin('IntegrationAssignment', (join) =>
          join
            .onRef('IntegrationAssignment.integrationId', '=', 'Integration.id')
            .on(({eb, or, ref}) =>
              or([
                eb('IntegrationAssignment.teamId', '=', ref('Team.id')),
                eb('IntegrationAssignment.orgId', '=', ref('Team.orgId'))
              ])
            )
        )
        .leftJoin('IntegrationRepoAccess', (join) =>
          join
            .onRef('IntegrationRepoAccess.integrationId', '=', 'Integration.id')
            .onRef('IntegrationRepoAccess.teamId', '=', 'Team.id')
        )
        .distinctOn(['Integration.userId', 'Integration.service', 'Team.id'])
        .select(({fn}) => [
          'Integration.id',
          'Integration.createdAt',
          'Integration.updatedAt',
          'Integration.userId',
          'Team.id as teamId',
          'Integration.providerId',
          'Integration.service',
          'Integration.providerUserId',
          'Integration.accountName',
          'Integration.isDefault',
          'Integration.isActive',
          'Integration.accessToken',
          'Integration.refreshToken',
          'Integration.accessTokenSecret',
          'Integration.scopes',
          'Integration.expiresAt',
          'Integration.expiredAt',
          fn.coalesce('IntegrationRepoAccess.meta', 'Integration.meta').as('meta')
        ])
        .where('Integration.userId', 'in', userIds)
        .where(({eb, or}) =>
          or([eb('Integration.isActive', '=', true), eb('Integration.expiredAt', 'is not', null)])
        )
        .where(({eb, or, ref}) =>
          or([
            eb('IntegrationProvider.scope', '=', 'global'),
            eb('IntegrationProvider.orgId', '=', ref('Team.orgId')),
            eb('IntegrationProvider.teamId', '=', ref('Team.id'))
          ])
        )
        .where(({eb, or}) =>
          or([
            eb('Integration.isDefault', '=', true),
            eb('IntegrationAssignment.integrationId', 'is not', null)
          ])
        )
        .orderBy('Integration.userId')
        .orderBy('Integration.service')
        .orderBy('Team.id')
        .orderBy('IntegrationAssignment.teamId', (ob) => ob.asc().nullsLast())
        .orderBy('IntegrationAssignment.orgId', (ob) => ob.asc().nullsLast())
        .orderBy('Integration.isActive', 'desc')
        .as('TeamMemberIntegrationAuth')
    )
    .selectAll()
    .$narrowType<IntegrationServiceMeta>()
}

export const selectAtlassianAuth = (teamIds: readonly string[], userIds: readonly string[]) => {
  return selectTeamMemberIntegrationAuth(teamIds, userIds)
    .select([
      sql<string>`coalesce("scopes", '')`.as('scope'),
      sql<string[]>`coalesce("meta" -> 'cloudIds', '[]'::jsonb)`.as('cloudIds')
    ])
    .where('service', '=', 'jira')
    .where('isActive', '=', true)
    .where('accessToken', 'is not', null)
    .where('refreshToken', 'is not', null)
    .where('providerUserId', 'is not', null)
    .$narrowType<{
      service: 'jira'
      meta: IntegrationAuthMetaByService['jira']
      accessToken: NotNull
      refreshToken: NotNull
      providerUserId: NotNull
    }>()
}

export const selectGitHubAuth = (teamIds: readonly string[], userIds: readonly string[]) => {
  return selectTeamMemberIntegrationAuth(teamIds, userIds)
    .select(({ref}) => [
      ref('providerUserId').as('login'),
      sql<string>`coalesce("scopes", '')`.as('scope')
    ])
    .where('service', '=', 'github')
    .where('isActive', '=', true)
    .where('accessToken', 'is not', null)
    .where('providerUserId', 'is not', null)
    .$narrowType<{
      service: 'github'
      meta: null
      accessToken: NotNull
      login: NotNull
    }>()
}

export const selectTemplateRef = () => {
  return getKysely()
    .selectFrom([
      'TemplateRef',
      sql<{
        name: string
        dimensions: {name: string; scaleRefId: string}[]
      }>`jsonb_to_record("TemplateRef"."template")`.as<'s'>(sql`s("name" text, "dimensions" json)`)
    ])
    .select(['id', 'createdAt', 's.name', 's.dimensions'])
}
export const selectTemplateScaleRef = () => {
  return getKysely()
    .selectFrom([
      'TemplateScaleRef',
      sql<{
        name: string
        values: {color: string; label: string}[]
      }>`jsonb_to_record("TemplateScaleRef"."scale")`.as<'s'>(sql`s("name" text, "values" json)`)
    ])
    .select(['id', 'createdAt', 's.name', 's.values'])
}

export const selectTemplateScale = () => {
  return getKysely()
    .selectFrom('TemplateScale')
    .where('removedAt', 'is', null)
    .leftJoin('TemplateScaleValue', 'TemplateScale.id', 'TemplateScaleValue.templateScaleId')
    .groupBy('TemplateScale.id')
    .selectAll('TemplateScale')
    .select(() => [
      sql<
        {color: string; label: string; sortOrder: string}[]
      >`json_agg(json_build_object('color', "TemplateScaleValue".color, 'label', "TemplateScaleValue".label, 'sortOrder', "TemplateScaleValue"."sortOrder") ORDER BY "TemplateScaleValue"."sortOrder")`.as(
        'values'
      )
    ])
}

export const selectTemplateDimension = () => {
  return getKysely().selectFrom('TemplateDimension').selectAll().where('removedAt', 'is', null)
}

export const selectTeamHealthCategories = () => {
  return getKysely().selectFrom('TeamHealthCategory').selectAll().where('removedAt', 'is', null)
}

export const selectTeamHealthQuestionPacks = () => {
  return getKysely().selectFrom('TeamHealthQuestionPack').selectAll()
}

export const selectTeamHealthQuestions = () => {
  return getKysely().selectFrom('TeamHealthQuestion').selectAll().where('removedAt', 'is', null)
}

export const selectTeamHealthTemplateQuestions = () => {
  return getKysely().selectFrom('TeamHealthTemplateQuestion').selectAll()
}

export const selectTeamHealthResponses = () => {
  return getKysely().selectFrom('TeamHealthResponse').selectAll()
}

export const selectTeamHealthCategorySummaries = () => {
  return getKysely().selectFrom('TeamHealthCategorySummary').selectAll()
}

export const selectSuggestedAction = () => {
  return getKysely()
    .selectFrom('SuggestedAction')
    .selectAll()
    .where('removedAt', 'is', null)
    .$narrowType<
      | {type: 'createNewTeam' | 'tryTheDemo'}
      | {
          type: 'inviteYourTeam' | 'tryRetroMeeting' | 'tryActionMeeting'
          teamId: string
        }
    >()
}

export const selectTeams = () => {
  const query = getKysely().selectFrom('Team').selectAll()
  return query
}

export const selectRetroReflections = () =>
  getKysely()
    .selectFrom('RetroReflection')
    .select([
      'id',
      'content',
      'createdAt',
      'creatorId',
      'isActive',
      'meetingId',
      'plaintextContent',
      'promptId',
      'reflectionGroupId',
      'sentimentScore',
      'sortOrder',
      'updatedAt'
    ])
    .select(({fn}) => [fn<ReactjiDB[]>('to_json', ['reactjis']).as('reactjis')])

export type CreditCard = {brand: string; expiry: string; last4: number}
export const selectOrganizations = () =>
  getKysely()
    .selectFrom('Organization')
    .select([
      'id',
      'activeDomain',
      'isActiveDomainTouched',
      'isPaid',
      'createdAt',
      'name',
      'periodEnd',
      'periodStart',
      'picture',
      'stripeId',
      'stripeSubscriptionId',
      'upcomingInvoiceEmailSentAt',
      'tier',
      'tierLimitExceededAt',
      'trialStartDate',
      'scheduledLockAt',
      'lockedAt',
      'useAI',
      'unpaidMessageHTML',
      'updatedAt',
      'couponId'
    ])
    .select(({fn}) => [fn<CreditCard | null>('to_json', ['creditCard']).as('creditCard')])

export const selectIcebreakerCards = () =>
  getKysely()
    .selectFrom('IcebreakerCard')
    .selectAll()
    .$narrowType<{spectrum: IcebreakerSpectrum | null}>()

export const selectIcebreakerResponses = () =>
  getKysely()
    .selectFrom('IcebreakerResponse')
    .select([
      'id',
      'createdAt',
      'updatedAt',
      'meetingId',
      'userId',
      'roundId',
      'text',
      'spectrumPosition',
      'gifUrl'
    ])

export const selectTeamPromptResponses = () => {
  const query = getKysely()
    .selectFrom('TeamPromptResponse')
    .select([
      'id',
      'createdAt',
      'updatedAt',
      'meetingId',
      'userId',
      'sortOrder',
      'content',
      'plaintextContent',
      'promptId',
      'sharedAt'
    ])
    .select(({fn}) => [fn<ReactjiDB[]>('to_json', ['reactjis']).as('reactjis')])
  return query as AssertedQuery<typeof query, {content: JSONContent}>
}
export const selectMeetingSettings = () => {
  const query = getKysely()
    .selectFrom('MeetingSettings')
    .selectAll()
    .select(({fn}) => [
      fn<JiraSearchQuery[]>('to_json', ['jiraSearchQueries']).as('jiraSearchQueries'),
      fn<Newmeetingphasetypeenum[]>('to_json', ['phaseTypes']).as('phaseTypes')
    ])
    .$narrowType<
      | {meetingType: 'action' | 'poker' | 'teamPrompt'}
      | {
          meetingType: 'retrospective'
          maxVotesPerGroup: NotNull
          totalVotes: NotNull
          disableAnonymity: NotNull
        }
    >()
  return query as AssertedQuery<
    typeof query,
    {jiraSearchQueries: JiraSearchQuery[]; phaseTypes: Newmeetingphasetypeenum[]}
  >
}
export const selectAgendaItems = () => getKysely().selectFrom('AgendaItem').selectAll()

export const selectNotificationPreferences = () =>
  getKysely()
    .selectFrom('NotificationPreference')
    .select(['id', 'userId', 'teamId', 'event'])
    // cast to text[] as kysely would otherwise not parse the array of enums
    .select(sql<Notificationwayenum[]>`ways::text[]`.as('ways'))

export const selectNotificationChannels = () =>
  getKysely()
    .selectFrom('NotificationChannel')
    .select([
      'NotificationChannel.id',
      'NotificationChannel.userId',
      'NotificationChannel.orgId',
      'NotificationChannel.teamId',
      'NotificationChannel.service',
      'NotificationChannel.integrationId',
      'NotificationChannel.channelId',
      'NotificationChannel.directChannelId',
      'NotificationChannel.channelName'
    ])
    .$narrowType<{service: 'slack' | 'mattermost' | 'msTeams' | null}>()

export const selectComments = () => {
  const query = getKysely()
    .selectFrom('Comment')
    .selectAll()
    .select(({fn}) => [fn<ReactjiDB[]>('to_json', ['reactjis']).as('reactjis')])
    .$narrowType<{content: JSONContent}>()
  return query as AssertedQuery<typeof query, {reactjis: ReactjiDB[]}>
}

export const selectTemplatePrompts = () => getKysely().selectFrom('TemplatePrompt').selectAll()

export const selectNewMeetings = () => {
  const query = getKysely()
    .selectFrom('NewMeeting')
    .select(({fn}) => [
      'id',
      'isLegacy',
      'createdAt',
      'updatedAt',
      'createdBy',
      'endedAt',
      'facilitatorStageId',
      'facilitatorUserId',
      'meetingCount',
      'meetingNumber',
      'name',
      'summarySentAt',
      'teamId',
      'meetingType',
      'meetingSeriesId',
      'scheduledEndTime',
      'summary',
      'sentimentScore',
      'engagement',
      'totalVotes',
      'maxVotesPerGroup',
      'disableAnonymity',
      'commentCount',
      'taskCount',
      'agendaItemCount',
      'storyCount',
      'templateId',
      'topicCount',
      'reflectionCount',
      'recallBotId',
      'videoMeetingURL',
      'templateRefId',
      'meetingPrompt',
      'summaryPageId',
      fn('to_json', ['phases']).as('phases'),
      fn('to_json', ['usedReactjis']).as('usedReactjis'),
      fn('to_json', ['transcription']).as('transcription'),
      fn('to_json', ['resetReflectionGroups']).as('resetReflectionGroups')
    ])
  return query as AssertedQuery<typeof query, AnyMeeting>
}

export const selectRetroSuggestedGrouping = () => {
  const query = getKysely()
    .selectFrom('RetroSuggestedGrouping')
    .selectAll()
    .select(({fn}) => [fn<AutogroupReflectionGroupType[]>('to_json', ['groups']).as('groups')])
  return query as AssertedQuery<typeof query, {groups: AutogroupReflectionGroupType[]}>
}

export const selectMeetingMembers = () =>
  getKysely().selectFrom('MeetingMember').selectAll().$narrowType<AnyMeetingMember>()

export const selectMassInvitations = () => getKysely().selectFrom('MassInvitation').selectAll()

export const selectNewFeatures = () => getKysely().selectFrom('NewFeature').selectAll()

export const selectTeamInvitations = () => getKysely().selectFrom('TeamInvitation').selectAll()

export const selectTasks = () =>
  getKysely()
    .selectFrom('Task')
    .select(({fn}) => [
      'id',
      'createdAt',
      'createdBy',
      'doneAt',
      'doneMeetingId',
      'dueDate',
      'integrationHash',
      'meetingId',
      'plaintextContent',
      'sortOrder',
      'status',
      'teamId',
      'discussionId',
      'threadParentId',
      'threadSortOrder',
      'updatedAt',
      'userId',
      // this is to match the previous behavior, no reason we couldn't export as json in the future
      sql<string>`content::text`.as('content'),
      fn<TaskTag[]>('to_json', ['tags']).as('tags'),
      fn<AnyTaskIntegration | null>('to_json', ['integration']).as('integration')
    ])

export const selectNotifications = () =>
  getKysely().selectFrom('Notification').selectAll().$narrowType<AnyNotification>()

export const selectPages = (queryCreator: Kysely<DB> | QueryCreator<DB> = getKysely()) =>
  queryCreator.selectFrom('Page').select([
    // do not select plaintextContent or yDoc.
    // yDoc is large and can't be sent via graphql
    'createdAt',
    'id',
    'isParentLinked',
    'isPrivate',
    'parentPageId',
    'Page.sortOrder',
    'Page.teamId',
    'title',
    'updatedAt',
    'Page.userId',
    'ancestorIds',
    'deletedAt',
    'deletedBy',
    'isDatabase',
    'isSyncedBlock',
    'isMeetingTOC',
    'summaryMeetingId'
  ])

export const selectPageAccess = () => getKysely().selectFrom('PageAccess').selectAll()
export const selectPageUserSortOrder = () => getKysely().selectFrom('PageUserSortOrder').selectAll()

export const selectPageExports = () => {
  const query = getKysely().selectFrom('PageExport').selectAll()
  return query as AssertedQuery<
    typeof query,
    {pagesJson: PageExportPageState[]; degradedJson: DegradedItem[]}
  >
}

export const selectDescendantPages = (
  db: ControlledTransaction<DB, []> | Kysely<DB>,
  pageId: number
) =>
  db.withRecursive('descendants', (qc) =>
    qc
      .selectFrom('Page')
      .select(['id', 'parentPageId'])
      .where('id', '=', pageId)
      .union(
        qc
          .selectFrom('Page as p')
          .innerJoin('descendants as d', 'd.id', 'p.parentPageId')
          .where('p.isParentLinked', '=', true)
          .select(['p.id', 'p.parentPageId'])
      )
  )

export const selectIntegrationDimensionFieldMap = () => {
  return getKysely().selectFrom('IntegrationDimensionFieldMap').selectAll()
}

export const selectIntegrationProvider = () => {
  return getKysely()
    .selectFrom('IntegrationProvider')
    .selectAll()
    .$narrowType<TIntegrationProvider>()
}

type IntegrationSearchQueryByService = {
  [S in keyof IntegrationSearchQueryJsonByService]: {
    service: S
    query: IntegrationSearchQueryJsonByService[S]
  }
}[keyof IntegrationSearchQueryJsonByService]

export const selectIntegrationSearchQuery = () => {
  return getKysely()
    .selectFrom('IntegrationSearchQuery')
    .selectAll()
    .$narrowType<IntegrationSearchQueryByService>()
}

export const selectMeetingSeries = () => {
  return getKysely().selectFrom('MeetingSeries').selectAll()
}

export const selectMeetingTemplates = () => {
  return getKysely().selectFrom('MeetingTemplate').selectAll()
}

export const selectTaskEstimate = () => {
  return getKysely().selectFrom('TaskEstimate').selectAll()
}

export const selectUser = () => {
  const query = getKysely()
    .selectFrom('User')
    .selectAll()
    .select(({fn}) => [fn<UserAuthIdentity[]>('to_json', ['identities']).as('identities')])
  return query as AssertedQuery<typeof query, {identities: UserAuthIdentity[]}>
}

export const selectPoll = () => {
  return getKysely().selectFrom('Poll').selectAll()
}

export const selectPollOption = () => {
  return getKysely().selectFrom('PollOption').selectAll()
}
export const selectOAuthAPIProvider = () => {
  return getKysely()
    .selectFrom('OAuthAPIProvider')
    .select(['id', 'clientId', 'createdAt', 'name', 'redirectUris', 'updatedAt'])
}

export const selectOAuthAPIGrant = () => {
  return getKysely()
    .selectFrom('OAuthAPIGrant')
    .select([
      'id',
      'clientId',
      'createdAt',
      'grantedOrgIds',
      'grantedPageIds',
      'grantedTeamIds',
      'lastUsedAt',
      'userId'
    ])
    .select(({fn}) => [fn<string[]>('to_json', ['scopes']).as('scopes')])
}

export const selectSupportThreads = () => {
  return getKysely().selectFrom('SupportThread').selectAll()
}

export const selectSupportThreadMembers = () => {
  return getKysely().selectFrom('SupportThreadMember').selectAll()
}

export const selectSupportMessages = () => {
  return getKysely().selectFrom('SupportMessage').selectAll()
}

export const selectOAuthAPICode = () => {
  return getKysely()
    .selectFrom('OAuthAPICode')
    .select(['id', 'clientId', 'createdAt', 'expiresAt', 'redirectUri', 'userId'])
    .select(({fn}) => [fn<string[]>('to_json', ['scopes']).as('scopes')])
}

export const selectUserDetails = () => {
  return getKysely().selectFrom('UserDetail').selectAll()
}

export const selectTeamDetails = () => {
  return getKysely().selectFrom('TeamDetail').selectAll()
}

export const selectPersonalAccessToken = () => {
  return getKysely()
    .selectFrom('PersonalAccessToken')
    .select([
      'id',
      'createdAt',
      'expiresAt',
      'grantedOrgIds',
      'grantedPageIds',
      'grantedTeamIds',
      'name',
      'lastUsedAt',
      'prefix',
      'revokedAt',
      'userId'
    ])
    .select(({fn}) => [fn<string[]>('to_json', ['scopes']).as('scopes')])
}
