import {Selectable, SelectQueryBuilder} from 'kysely'
import type {JobType} from '../../../embedder/custom'
import type {RepoAccessMeta} from './RepoAccessMeta'
import {
  type selectAgendaItems,
  type selectAtlassianAuth,
  type selectComments,
  type selectDiscussion,
  type selectGitHubAuth,
  type selectIntegrationDimensionFieldMap,
  type selectIntegrationSearchQuery,
  type selectMassInvitations,
  type selectMeetingSeries,
  type selectMeetingSettings,
  type selectMeetingTemplates,
  type selectNewFeatures,
  type selectNewMeetings,
  type selectOAuthAPICode,
  type selectOAuthAPIProvider,
  type selectOrganizations,
  type selectPageExports,
  type selectPages,
  selectPersonalAccessToken,
  type selectPoll,
  type selectPollOption,
  type selectTemplatePrompts,
  type selectRetroReflections,
  type selectRetroSuggestedGrouping,
  type selectSuggestedAction,
  type selectSupportMessages,
  type selectSupportThreadMembers,
  type selectSupportThreads,
  type selectTaskEstimate,
  type selectTasks,
  type selectTeamInvitations,
  type selectIntegration,
  type selectIntegrationAuth,
  type selectNotificationChannels,
  type selectNotificationPreferences,
  type selectTeamMemberIntegrationAuth,
  type selectTeamHealthCategories,
  type selectTeamHealthCategorySummaries,
  type selectTeamHealthQuestionPacks,
  type selectTeamHealthQuestions,
  type selectTeamHealthResponses,
  type selectTeamHealthTemplateQuestions,
  type selectIcebreakerCards,
  type selectIcebreakerResponses,
  type selectTeamPromptResponses,
  type selectTeams,
  type selectTemplateDimension,
  type selectTemplateScale,
  type selectTemplateScaleRef,
  selectTimelineEvent,
  type selectUser
} from '../select'

import {
  AIPrompt as AIPromptPG,
  type DB,
  Insight as InsightPG,
  OrganizationUser as OrganizationUserPG,
  PageAccessRequest as PageAccessRequestPG,
  PageExternalAccess as PageExternalAccessPG,
  PageOrganizationAccess as PageOrganizationAccessPG,
  PageTeamAccess as PageTeamAccessPG,
  PageUserAccess as PageUserAccessPG,
  TeamMember as TeamMemberPG
} from './pg'

export type {TaskTag} from 'parabol-client/shared/types'
export type {CreditCard} from '../select'

export type OAuthAPIProvider = ExtractTypeFromQueryBuilderSelect<typeof selectOAuthAPIProvider>
export type OAuthAPICode = ExtractTypeFromQueryBuilderSelect<typeof selectOAuthAPICode>
export type SupportThread = ExtractTypeFromQueryBuilderSelect<typeof selectSupportThreads>
export type SupportThreadMember = ExtractTypeFromQueryBuilderSelect<
  typeof selectSupportThreadMembers
>
export type SupportMessage = ExtractTypeFromQueryBuilderSelect<typeof selectSupportMessages>

type ExtractTypeFromQueryBuilderSelect<T extends (...args: any[]) => any> =
  ReturnType<T> extends SelectQueryBuilder<_, _, infer X> ? X : never

export type ReactjiDB = {id: string; userId: string}

export type JiraDimensionField = {
  dimensionName: string
  cloudId: string
  projectKey: string
  issueKey: string
  fieldName: string
  fieldType: string
  fieldId: string
}

export type UsedReactjis = Record<string, number>
export type TranscriptBlock = {
  speaker: string
  words: string
}

export type AutogroupReflectionGroupType = {
  groupTitle: string
  reflectionIds: string[]
}

/** Accept all writes the optional fields so undo can restore each card exactly. */
export type ResetReflectionGroupType = AutogroupReflectionGroupType & {
  reflectionGroupId?: string
  intoReflectionGroupId?: string
  sortOrderByReflectionId?: Record<string, number>
  intoPriorTitle?: string | null
  intoPriorSmartTitle?: string | null
  intoAppliedTitle?: string | null
}

export type SuggestedGroupsModeType = 'similarity' | 'ai'
export type RetroSuggestedGrouping = ExtractTypeFromQueryBuilderSelect<
  typeof selectRetroSuggestedGrouping
>

export interface Organization
  extends ExtractTypeFromQueryBuilderSelect<typeof selectOrganizations> {}
export type OrganizationUser = Selectable<OrganizationUserPG>

export type Reactable = RetroReflection | TeamPromptResponse | Comment
export interface RetroReflection
  extends ExtractTypeFromQueryBuilderSelect<typeof selectRetroReflections> {}

export type SuggestedAction = ExtractTypeFromQueryBuilderSelect<typeof selectSuggestedAction>

export interface Team extends ExtractTypeFromQueryBuilderSelect<typeof selectTeams> {}

export type TeamMember = Selectable<TeamMemberPG>
export type Integration = ExtractTypeFromQueryBuilderSelect<typeof selectIntegration>

export type NotificationPreference = ExtractTypeFromQueryBuilderSelect<
  typeof selectNotificationPreferences
>

export type NotificationChannel = ExtractTypeFromQueryBuilderSelect<
  typeof selectNotificationChannels
>

export type TeamMemberIntegrationAuth = ExtractTypeFromQueryBuilderSelect<
  typeof selectTeamMemberIntegrationAuth
>
export type IntegrationAuth = ExtractTypeFromQueryBuilderSelect<typeof selectIntegrationAuth>
export type TeamPromptResponse = ExtractTypeFromQueryBuilderSelect<typeof selectTeamPromptResponses>
export type IcebreakerCard = ExtractTypeFromQueryBuilderSelect<typeof selectIcebreakerCards>
export type IcebreakerCardKind = IcebreakerCard['kind']
export type IcebreakerResponse = ExtractTypeFromQueryBuilderSelect<typeof selectIcebreakerResponses>
export type TeamHealthCategory = ExtractTypeFromQueryBuilderSelect<
  typeof selectTeamHealthCategories
>
export type TeamHealthQuestionPack = ExtractTypeFromQueryBuilderSelect<
  typeof selectTeamHealthQuestionPacks
>
export type TeamHealthQuestion = ExtractTypeFromQueryBuilderSelect<typeof selectTeamHealthQuestions>
export type TeamHealthTemplateQuestion = ExtractTypeFromQueryBuilderSelect<
  typeof selectTeamHealthTemplateQuestions
>
export type TeamHealthResponse = ExtractTypeFromQueryBuilderSelect<typeof selectTeamHealthResponses>
export type TeamHealthCategorySummary = ExtractTypeFromQueryBuilderSelect<
  typeof selectTeamHealthCategorySummaries
>
export type TemplateScale = ExtractTypeFromQueryBuilderSelect<typeof selectTemplateScale>

// TODO refactor getTemplateScaleRefsByIds to kysely
export type TemplateScaleRef = ExtractTypeFromQueryBuilderSelect<typeof selectTemplateScaleRef>

export type MeetingSettings = ExtractTypeFromQueryBuilderSelect<typeof selectMeetingSettings>
export type PokerMeetingSettings = MeetingSettings & {meetingType: 'poker'}
export type RetrospectiveMeetingSettings = MeetingSettings & {
  meetingType: 'retrospective'
}
export type {FeatureFlag} from '../../utils/featureFlags'

export type AgendaItem = ExtractTypeFromQueryBuilderSelect<typeof selectAgendaItems>

export type TemplateDimension = ExtractTypeFromQueryBuilderSelect<typeof selectTemplateDimension>

export type Comment = ExtractTypeFromQueryBuilderSelect<typeof selectComments>
export type TemplatePrompt = ExtractTypeFromQueryBuilderSelect<typeof selectTemplatePrompts>
export type Insight = Selectable<InsightPG>

export type NewMeeting = ExtractTypeFromQueryBuilderSelect<typeof selectNewMeetings>
export type NewFeature = ExtractTypeFromQueryBuilderSelect<typeof selectNewFeatures>
export type TeamInvitation = ExtractTypeFromQueryBuilderSelect<typeof selectTeamInvitations>
export type Task = ExtractTypeFromQueryBuilderSelect<typeof selectTasks>
export type TaskEstimate = ExtractTypeFromQueryBuilderSelect<typeof selectTaskEstimate>

export type Discussion = ExtractTypeFromQueryBuilderSelect<typeof selectDiscussion>
// userSortOrder comes from PageUserSortOrder table, and is sometimes prefetched for performance
export type Page = ExtractTypeFromQueryBuilderSelect<typeof selectPages> & {
  userSortOrder?: string | null
}
export type MassInvitation = ExtractTypeFromQueryBuilderSelect<typeof selectMassInvitations>
export type PageAccessRequest = Selectable<PageAccessRequestPG>
export type PageExternalAccess = Selectable<PageExternalAccessPG>
export type PageAccessUser = Omit<Selectable<PageUserAccessPG>, 'pageId'>
export type PageAccessTeam = Omit<Selectable<PageTeamAccessPG>, 'pageId'>
export type PageAccessOrganization = Omit<Selectable<PageOrganizationAccessPG>, 'pageId'>

export type AIPrompt = Selectable<AIPromptPG>

export type JiraSearchQuery = {
  id: string
  queryString: string
  isJQL: boolean
  projectKeyFilters?: string[]
  lastUsedAt: string
}

export type JiraSearchQueryJson = {
  queryString: string
  isJQL: boolean
  projectKeyFilters: string[]
}

export type GitHubSearchQueryJson = {
  queryString: string
}

export type GitLabSearchQueryJson = {
  queryString: string
  projectIds: string[]
}

export type LinearSearchQueryJson = {
  queryString: string
  projectIds: string[]
  teamIds: string[]
}

export type AzureDevOpsSearchQueryJson = {
  queryString: string
  isWIQL: boolean
  projectNames: string[]
}

/** What each service's issueSearch.buildQuery stores in IntegrationSearchQuery.query */
export type IntegrationSearchQueryJsonByService = {
  jira: JiraSearchQueryJson
  jiraServer: JiraSearchQueryJson
  github: GitHubSearchQueryJson
  gitlab: GitLabSearchQueryJson
  linear: LinearSearchQueryJson
  azureDevOps: AzureDevOpsSearchQueryJson
  clickup: {queryString: string; listIds: string[]}
}

export type IntegrationSearchQuery = ExtractTypeFromQueryBuilderSelect<
  typeof selectIntegrationSearchQuery
>

export type JiraAuthMeta = {cloudIds: string[]}

/** A Slack login is a workspace, so the person's own id in it and the workspace's name ride along here */
export type SlackAuthMeta = {slackTeamName: string; slackUserId: string; botUserId: string}

/** A login the Mattermost plugin made is the one channel it was linked from, so that channel's name rides along. A webhook's login has none */
export type MattermostAuthMeta = {channelName: string}

/** What a service's login carries as meta on a team, from Integration.meta or the team's IntegrationRepoAccess.meta; services absent here have meta: null.
 * This map is the only place to extend when a new integration stores auth meta. */
export type IntegrationAuthMetaByService = {
  jira: JiraAuthMeta
  azureDevOps: RepoAccessMeta | null
  slack: SlackAuthMeta
  mattermost: MattermostAuthMeta | null
}

export type AtlassianAuth = ExtractTypeFromQueryBuilderSelect<typeof selectAtlassianAuth>

export type GitHubAuth = ExtractTypeFromQueryBuilderSelect<typeof selectGitHubAuth>
export type IntegrationDimensionFieldMap = ExtractTypeFromQueryBuilderSelect<
  typeof selectIntegrationDimensionFieldMap
>

export type TAuthIdentity = 'GOOGLE' | 'LOCAL' | 'MICROSOFT'

export type UserAuthIdentity = {
  id: string
  isEmailVerified?: boolean
  type: TAuthIdentity
}
export type User = ExtractTypeFromQueryBuilderSelect<typeof selectUser>

export type Poll = ExtractTypeFromQueryBuilderSelect<typeof selectPoll>

export type PollOption = ExtractTypeFromQueryBuilderSelect<typeof selectPollOption>
export type MeetingSeries = ExtractTypeFromQueryBuilderSelect<typeof selectMeetingSeries>
export type MeetingTemplate = ExtractTypeFromQueryBuilderSelect<typeof selectMeetingTemplates>

export type EmbeddingsJobQueueV2 = Omit<Selectable<DB['EmbeddingsJobQueueV2']>, 'jobData'> & {
  jobType: JobType
  jobData: Record<string, any>
}

export type TimelineEvent = ExtractTypeFromQueryBuilderSelect<typeof selectTimelineEvent>

export type PersonalAccessToken = ExtractTypeFromQueryBuilderSelect<
  typeof selectPersonalAccessToken
>

export type PageExport = ExtractTypeFromQueryBuilderSelect<typeof selectPageExports>
