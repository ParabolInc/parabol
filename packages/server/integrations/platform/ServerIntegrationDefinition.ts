import type {GraphQLResolveInfo} from 'graphql'
import type {IntegrationMeta} from 'parabol-client/shared/integrations/IntegrationMeta'
import type {DataLoaderWorker, GQLContext, InternalContext} from '../../graphql/graphql'
import type {NotificationIntegration} from '../../graphql/mutations/helpers/notifications/NotificationIntegrationHelper'
import type {DirectMessageNotification} from '../../graphql/mutations/helpers/notifications/Notifier'
import type {TaskEstimateInput} from '../../graphql/public/resolverTypes'
import type {ChatNotificationEvent} from '../../notifications/notificationEventWays'
import type {IntegrationAuth, Task, TeamMemberIntegrationAuth} from '../../postgres/types'
import type {EstimatePushResult} from '../../postgres/types/EstimatePushResult'
import type {TIntegrationProvider} from '../../postgres/types/IntegrationProvider'
import type {JsonObject} from '../../postgres/types/pg'
import type {InspirationIssue, IssuePage} from './InspirationIssue'
import type {TaskIntegrationManager} from './TaskIntegrationManager'

export interface ServiceRepo {
  service: IntegrationMeta['service']
}

export interface IntegrationCtx {
  dataLoader: DataLoaderWorker
  teamId: string
  userId: string
}

export interface GqlIntegrationCtx extends IntegrationCtx {
  context: GQLContext
  info: GraphQLResolveInfo
}

export interface IssueCreateCapability {
  initManager(ctx: GqlIntegrationCtx): Promise<TaskIntegrationManager | null>
}

export interface IssueReadCtx extends IntegrationCtx {
  context: InternalContext
  info: GraphQLResolveInfo
  task: Task
  viewerId: string
  /** Selection spliced into the vendor query by services proxied through a nested schema; '...info' forwards the client's */
  fieldsToFetch: string
}

export interface IssueLink {
  identifier: string
  url: string
  title: string
}

export type IssueLinkCtx = Omit<IssueReadCtx, 'fieldsToFetch'>

export interface IssueReadCapability {
  /** The raw issue payload in the shape the service's TaskIntegration GraphQL type resolves — never re-wrapped, so __typename/discriminant keys survive */
  getIssue(ctx: IssueReadCtx): Promise<unknown>
  /** The issue in the same shape for every service, read with the same access as getIssue. null when the issue can't be read */
  getIssueLink(ctx: IssueLinkCtx): Promise<IssueLink | null>
  /** The Task.integrationHash a client echoed, parsed into the issue parts the Task row stores. null when malformed */
  parseIntegrationHash(integrationHash: string): IssueParts | null
}

export interface IssueSearchCapability<TQuery extends JsonObject = JsonObject> {
  /** Validates a client-supplied search before it is stored as IntegrationSearchQuery.query; services with issueSearch offer stored searches back as recents */
  buildQuery(queryString: string, meta: JsonObject): TQuery | Error
}

/** The dataloaders reach the repo fetchers with a bare RootDataLoader, the capabilities with the request's worker */
export type RepoFetchCtx = Omit<IntegrationCtx, 'dataLoader'> & {
  dataLoader: Pick<DataLoaderWorker, 'get'>
}

export interface RepoListCapability<TRepo extends ServiceRepo> {
  /** Every repo/project the viewer can create issues in, in the exact object shape the client and the prev-used Redis cache already store. A service with repoAccess returns only what the connection shares. An Error is the remote failure and must never be cached */
  fetchRepos(ctx: GqlIntegrationCtx): Promise<TRepo[] | Error>
  /** What createTaskIntegration takes for this repo; the caches dedupe on service + this */
  integrationRepoId(repo: TRepo): string
  /** The label the repo picker renders */
  name(repo: TRepo): string
  /** How old the cached list may get before it is refetched in the background; one minute when absent */
  refreshAfterMs?: number
}

/**
 * The viewer limits which of their repos/projects a team reaches through their connection.
 * The choice lives in IntegrationRepoAccess.meta as a RepoAccessMeta, one per login and team, and every capability of the service must honor it
 */
export interface RepoAccessCapability<TRepo extends ServiceRepo> {
  /** Every repo/project the viewer's account can see, shared or not. Only the access picker may show these */
  fetchAvailableRepos(ctx: GqlIntegrationCtx): Promise<TRepo[] | Error>
}

export interface EstimatePushCtx extends GqlIntegrationCtx {
  task: Task
  taskEstimate: TaskEstimateInput
  stageId: string
  viewerId: string
  meetingName: string
  discussionURL: string
}

export interface DimensionFieldCtx extends GqlIntegrationCtx {
  task: Task
  viewerId: string
}

/** Which stored mapping applies to a task: the repo/project it lives in and, for services whose fields vary by issue type, that type */
export interface DimensionFieldKey {
  repoId: string
  issueType: string | null
  /** Field ids the current issue can accept. When set, stored rows for other fields are ignored and a row saved for another issue type may be reused; when absent only an exact issue type match counts. Drop an id only after a read that says the field is gone, never because a read failed: a dropped id silently sends the push to a comment */
  usableFieldIds?: string[]
}

export interface DimensionFieldTarget {
  fieldId: string
  /** The service's human-readable name for fieldId; null when fieldId is already the label (templates, sentinels) or the service knows no name for it */
  fieldName: string | null
  fieldType: string
}

export interface ServiceField {
  /** What updateIntegrationDimensionField takes; the sentinels and a label template are their own id */
  fieldId: string
  label: string
  type: string
}

export type EstimatePushTarget = 'comment' | 'field' | 'label'

export interface ServiceFieldListing {
  options: ServiceField[]
  helpUrl?: string
}

export interface EstimatePushCapability {
  targets: EstimatePushTarget[]
  /** An Error is the user-visible failure message; analytics and the TaskEstimate insert read the result */
  pushEstimate(ctx: EstimatePushCtx): Promise<EstimatePushResult | Error>
  /** The mapping key for this task; null when the issue or auth cannot be resolved */
  resolveDimensionFieldKey(ctx: DimensionFieldCtx): Promise<DimensionFieldKey | null>
  /** Turns a chosen field id into the row to store. Sentinels never reach this, and updateIntegrationDimensionField has already checked the id against listDimensionFields for field services */
  describeDimensionField(
    ctx: DimensionFieldCtx,
    key: DimensionFieldKey,
    fieldId: string
  ): Promise<DimensionFieldTarget | Error>
  /** The fields a facilitator can map this dimension to on this task. Label services return no options — the client offers the editable template instead. helpUrl explains a field the service knows is missing, even when other options exist */
  listDimensionFields(ctx: DimensionFieldCtx): Promise<ServiceFieldListing>
}

export interface IssueListCapability {
  /** Re-runs a drawer search for the viewer with enough detail to draft from: the page's first issues, newest first, dated no later than its before. Returning a full page means older ones may remain. [] when not connected or the service fails */
  listIssues(
    ctx: GqlIntegrationCtx,
    searchQuery: string,
    page: IssuePage
  ): Promise<InspirationIssue[]>
}

export interface NotifyCtx extends IntegrationCtx {
  event: ChatNotificationEvent
}

/** One place a chat tool posts for a team: the login that posts and, when the tool has channels, which one */
export interface NotifyTarget {
  auth: TeamMemberIntegrationAuth
  provider: TIntegrationProvider
  /** null for a webhook, which only posts to the channel it was made for */
  channelId: string | null
}

/** Posts a team's meeting events to a chat tool. Where each member wants them is theirs to choose in NotificationChannel and NotificationPreference */
export interface NotifyCapability {
  /** One notifier per place the service posts the event for the team, where userId is whoever set the event off. Build them from loadNotifyTargets */
  loadNotifiers(ctx: NotifyCtx): Promise<NotificationIntegration[]>
  /** What the settings call a login: its workspace, or the host its webhook posts to */
  getConnectionName(auth: IntegrationAuth, provider: TIntegrationProvider | null): string
  /** The channel that reaches a login's owner alone. Absent for a service that can only post to a channel */
  getDirectChannelId?(auth: IntegrationAuth): string | null
  /** The channel a team posts to once a login is connected from it, given the one its owner picked while signing in. Absent for a webhook, which has none to choose */
  getFirstChannelId?(auth: IntegrationAuth, pickedChannelId: string | undefined): Promise<string>
  /** Sends one person their own alert, when they chose to get it this way */
  sendNotificationToUser?(
    dataLoader: DataLoaderWorker,
    notification: DirectMessageNotification,
    userId: string
  ): Promise<void>
}

/** What a service stores for a linked issue: the private dedup key and the parts the Task row keeps */
export interface IssueRef {
  integrationHash: string
  integration: NonNullable<Task['integration']>
}

type WithoutAccessUser<T> = T extends unknown ? Omit<T, 'accessUserId'> : never
/** A linked issue as the Task row stores it, minus whose auth reaches it */
export type IssueParts = WithoutAccessUser<NonNullable<Task['integration']>>

export interface ServerIntegrationCapabilities<TRepo extends ServiceRepo = ServiceRepo> {
  issueCreate?: IssueCreateCapability
  issueRead?: IssueReadCapability
  issueSearch?: IssueSearchCapability
  issueList?: IssueListCapability
  repoList?: RepoListCapability<TRepo>
  repoAccess?: RepoAccessCapability<TRepo>
  estimatePush?: EstimatePushCapability
  notify?: NotifyCapability
}

export type IntegrationCapabilityKey = keyof ServerIntegrationCapabilities

export abstract class ServerIntegrationDefinition {
  abstract readonly service: IntegrationMeta['service']
  abstract readonly title: string
  abstract readonly authStrategy: 'oauth1' | 'oauth2' | 'pat' | 'webhook'
  abstract readonly capabilities: ServerIntegrationCapabilities
  /** The viewer's usable auth row for this team, refreshed first when the service supports it */
  async resolveAuth(ctx: IntegrationCtx): Promise<TeamMemberIntegrationAuth | null> {
    const {dataLoader, teamId, userId} = ctx
    const auth = await dataLoader.get('freshAuth').load({service: this.service, teamId, userId})
    return auth?.accessToken ? auth : null
  }

  /** A team, org, or global provider row exists. Services whose connect flow needs the global row override this */
  async isAvailable(ctx: IntegrationCtx) {
    return this.hasSharedProvider(ctx)
  }

  /** The viewer's active auth row for this team as stored — never refreshed, so it is safe to read on any surface. Services whose grant may not cover them override this */
  async getAuthRow(ctx: IntegrationCtx): Promise<TeamMemberIntegrationAuth | null> {
    const {dataLoader, teamId, userId} = ctx
    const auth = await dataLoader
      .get('teamMemberIntegrationAuthsByServiceTeamAndUserId')
      .load({service: this.service, teamId, userId})
    return auth?.accessToken ? auth : null
  }

  /** A cheap DB-row check. Never refreshes tokens — resolveAuth does that at time of use. */
  async isConnected(ctx: IntegrationCtx) {
    return !!(await this.getAuthRow(ctx))
  }

  protected async hasSharedProvider(ctx: IntegrationCtx) {
    const {dataLoader, teamId} = ctx
    const team = await dataLoader.get('teams').loadNonNull(teamId)
    const providers = await dataLoader
      .get('sharedIntegrationProviders')
      .load({service: this.service, orgIds: [team.orgId], teamIds: [teamId]})
    return providers.length > 0
  }

  /** The team- and org-scoped provider rows for this team, which connect flows prefer over the global row */
  async getSharedProviders(ctx: IntegrationCtx): Promise<TIntegrationProvider[]> {
    const {dataLoader, teamId} = ctx
    const team = await dataLoader.get('teams').loadNonNull(teamId)
    const providers = await dataLoader
      .get('sharedIntegrationProviders')
      .load({service: this.service, orgIds: [team.orgId], teamIds: [teamId]})
    return providers.filter(({scope}) => scope !== 'global')
  }

  /** The instance-wide (cloud) provider row, the only one some connect flows can use */
  async getGlobalProvider(ctx: IntegrationCtx): Promise<TIntegrationProvider | null> {
    const [globalProvider] = await ctx.dataLoader
      .get('sharedIntegrationProviders')
      .load({service: this.service, orgIds: [], teamIds: []})
    return globalProvider ?? null
  }

  getCapabilityKeys() {
    const keys = Object.keys(this.capabilities) as IntegrationCapabilityKey[]
    return keys.filter((key) => this.capabilities[key] !== undefined)
  }
}
