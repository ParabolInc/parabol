# Contributing an integration

An integration connects Parabol to a service such as Jira, GitHub or Linear. A task can link to an issue there, Sprint Poker can estimate its issues and push the estimate back, and the retro and standup drawers can list them.

This guide is for adding a new task integration. A chat tool that a team's meetings post to follows the same shape, with its own capability: see [Chat tools](#chat-tools). Read it once before you start, then keep [Linear](../../packages/server/integrations/linear) open as your example, or [Azure DevOps](../../packages/server/integrations/azureDevOps) for a REST API.

## How an integration is put together

Every integration has three parts, each in a folder named for the service (`asana`, `clickup`):

| Part | Where | What it does |
| --- | --- | --- |
| Server definition | `packages/server/integrations/<service>/<Service>ServerIntegration.ts` | Auth, plus the capabilities the server offers: create, read, search, list repos, push estimates |
| Client definition | `packages/client/integrations/<service>/<Service>ClientIntegration.ts` | Name, logo, the connect popup, and the panels the app shows |
| Shared files | `packages/client/integrations/<service>/shared/` | What both sides import: `<service>IntegrationMeta.ts` (service, title, description) and the id codecs |

Each definition is registered once, in [`packages/server/integrations/platform/registry.ts`](../../packages/server/integrations/platform/registry.ts) and [`packages/client/integrations/platform/registry.ts`](../../packages/client/integrations/platform/registry.ts). Most of the app asks the registries what a service can do; this guide points out each place that still names services. The client registry is in popularity order, so a new task service goes after the existing ones.

A few rules keep the layers apart. Lint enforces the first one.

- Inside `packages/client/integrations/`, the server may import only the `*/shared/` folders. Files in `shared/` may import only other `shared/` folders and `types/constEnums`: no React, no Relay, nothing else from the client and nothing from the server.
- `packages/server/postgres/` never imports from `integrations/`. When a column needs an integration's JSON shape, declare it in `packages/server/postgres/types`, as `RepoAccessMeta` is.
- GraphQL resolvers stay in `packages/server/graphql/public/types` and `mutations`. The schema loads those folders flat, so a resolver moved into a subfolder silently stops working. Keep the resolver thin and put the work in `integrations/<service>/`.
- Name every file for what it exports. Never use `index.ts`.

## Quick start

```sh
pnpm integration:new asana --title Asana \
  --api-url https://app.asana.com/api/1.0 \
  --authorize-url https://app.asana.com/-/oauth_authorize \
  --token-url https://app.asana.com/-/oauth_token
pnpm kysely migrate:latest && pnpm pg:generate
pnpm relay:build && pnpm typecheck
pnpm test:server integrations/platform/__tests__/conformance.test.ts
pnpm test:client integrations/platform/__tests__/conformance.test.ts
```

The service name is a camelCase key that names the folders, the env vars and the OAuth redirect. A one-word brand gets a lowercase key, as `github` and `gitlab` do. The type names come from `--title` when it spells the key, so `clickup --title ClickUp` gives `ClickUpServerIntegration.ts`, `CLICKUP_CLIENT_ID` and `/auth/clickup`. Otherwise they use the key with its first letter capitalized. The key becomes a database enum value, so choose it with care.

The three URLs are for a service everyone reaches at the same address. Pass all three, each an `https` URL:
- `--authorize-url`, where the person approves access. It is written into `<Service>ClientManager`.
- `--token-url`, where the server trades the code for a token. It is written into `<Service>OAuth2Manager`.
- `--api-url`, the base of the service's API. It becomes the global provider's `serverBaseUrl` in `primeIntegrations.ts`. The stubs make no API calls yet.

For a service each customer runs on their own server, as GitLab can be, pass `--self-hosted` instead of the URLs. Its OAuth paths then resolve against the provider's `serverBaseUrl`. The global provider reads it from `<SERVICE>_SERVER_URL`; team and org providers set their own. Pass `--description` to set the line shown on the integrations page, and `--dry-run` to see what would change without writing anything.

The script writes:

- the server folder: a definition with a stub for every task capability, an OAuth2 manager, and a task manager
- the client folder: a definition, a connect popup, an icon, the shared meta and an issue id codec with its test
- a placeholder logo in `packages/client/styles/theme/images/graphics/`
- `<Service>IntegrationService.graphql`, and a migration that adds the service to the `IntegrationProviderServiceEnum` database enum. Postgres cannot drop an enum value, so the migration's `down` does nothing

It also adds the service to these lists: both GraphQL service enums, the codegen mappers, the stored task shape, the saved-search types, the provider types, both registries, the OAuth2 managers, the GraphQL typename maps, the meeting summary export, the report labels, the global provider setup and `.env.example`. It checks every one of those files first and writes nothing if one has changed shape.

After those commands, typecheck and the server conformance suite pass. The client suite fails until the service has a scoping tab (see [Client capabilities](#client-capabilities)).

### After the scaffold

- Replace the stubs. Five return a "not implemented" error: `fetch<Service>Repos`, `pushEstimateTo<Service>`, `describe<Service>DimensionField`, and `createTask` and `addCreatedBySomeoneElseComment` in `<Service>ServerManager`. Four others quietly return nothing: `resolve<Service>TaskIntegration`, `resolve<Service>DimensionFieldKey`, `list<Service>DimensionFields`, and `build<Service>SearchQuery`, which only checks the search and trims it.
- Match the OAuth requests to what the service documents.
  - `<Service>OAuth2Manager` posts a form body with `client_id`, `client_secret` and `grant_type`, plus `code` and `redirect_uri` when authorizing or `refresh_token` when refreshing. Some services want JSON, HTTP Basic credentials, or fewer fields.
  - `<Service>ClientManager` sends `client_id`, `redirect_uri`, `state`, `scope` and `response_type`. Set `SCOPES`, and drop any parameter the service rejects.
  - The endpoints are `TOKEN_URL` and `AUTHORIZE_URL`, set from your flags. With `--self-hosted` they are the placeholder paths `TOKEN_PATH` (`/oauth/token`) and `AUTH_PATH` (`/oauth/authorize`), which resolve against the provider's `serverBaseUrl`. Point them at the service's real paths.
- Replace the placeholder logo with the bare symbol from the vendor's brand kit, on a square viewBox. Add a `darkSrc` only when the kit calls for a light mark on dark.
- Replace the generated `<Service>Icon`, an `<img>`, with an inline SVG component like `LinearSVG`. The drawer tab colors the icon with `[&_path]:fill-current` and `iconClassName` targets its paths, and neither reaches inside an `<img>`. Take gradient ids from `useId` so two copies on a page don't clash.
- In the service's OAuth app, register `<app origin>/auth/<service in lowercase>` as the redirect URL.
- Set `<SERVICE>_CLIENT_ID` and `<SERVICE>_CLIENT_SECRET` in `.env`, plus `<SERVICE>_SERVER_URL` with `--self-hosted`. Then restart `pnpm dev` so the global provider picks them up.

## Server capabilities

A capability is an object on the server definition's `capabilities`. The interfaces in [`ServerIntegrationDefinition.ts`](../../packages/server/integrations/platform/ServerIntegrationDefinition.ts) say exactly what each function takes and returns.

| Capability | What it powers | What you write | Example |
| --- | --- | --- | --- |
| `issueCreate` | Pushing a Parabol task to the service | `initManager`, which returns a `TaskIntegrationManager` that creates the issue and comments on it | `azureDevOps/AzureDevOpsServerManager.ts` (`createTask`, `addCreatedBySomeoneElseComment`) |
| `issueRead` | Showing a linked task's issue | `getIssue`, which returns the source of your issue GraphQL type, and `parseIntegrationHash` | `azureDevOps/resolveAzureDevOpsTaskIntegration.ts` |
| `issueSearch` | Saved searches in the Sprint Poker scope tab | `buildQuery`, which checks the search the client sends before it is stored, and rejects meta keys it does not know | `linear/buildLinearSearchQuery.ts` |
| `repoList` | The projects a task can be pushed to | `fetchRepos`, `integrationRepoId` and `name` | `linear/fetchLinearTeamsAndProjects.ts` |
| `repoAccess` | Letting someone pick which projects a team reaches through their connection | `fetchAvailableRepos`, returning the same repo type as `repoList`, plus `repoAccess` and `availableRepos` on `<Service>IntegrationService.graphql`, an `isUserViewer('source.userId')` rule for each in `permissions.ts`, and a settings panel. Every other capability must respect the choice | `azureDevOps/` |
| `estimatePush` | Sprint Poker writing the final estimate to the issue | the push targets, `pushEstimate`, and the three dimension-field functions (see [Estimate fields](#estimate-fields)) | `azureDevOps/`, which lists fields from the live issue. `linear/` has fixed fields |
| `issueList` | Issues in the retro and standup drawers, and AI standup drafts | `listIssues`. Also add the service to `ServiceEnum.graphql` (then run `pnpm relay:build`), to the drawer-source list in the server `registry.test.ts`, and to the client files in [Drawer sources](#drawer-sources) | `azureDevOps/listAzureDevOpsIssues.ts` and its test |

Every service in `TaskServiceEnum` must implement `issueCreate`, `issueRead`, `issueSearch`, `repoList` and `estimatePush`. The conformance suite checks this.

The scaffold declares `<Service>Repo` in `fetch<Service>Repos.ts` and names it in `repoList: RepoListCapability<<Service>Repo>`. Change its fields to what the service returns, and `RemoteRepoIntegration` picks them up. `fetchRepos` gets no auth, so load it with `dataLoader.get('freshAuth').load({service, teamId, userId})`, as Linear does. The list is cached. A read that finds it more than a minute old returns the cached list and fetches a new one in the background. When listing takes many requests against a tight rate limit, set `refreshAfterMs` on `repoList` to refetch less often. Its GraphQL type is `RepoContainer`. To use your own, add a type that implements `RepoIntegration`, name it in [`RepoIntegration.ts`](../../packages/server/graphql/public/types/RepoIntegration.ts), and change `repos` in `<Service>IntegrationService.graphql` to match, as Azure DevOps does.

Functions that call the service return an `Error` when it fails and never throw: `fetchRepos`, `fetchAvailableRepos`, `pushEstimate`, `describeDimensionField`, `createTask` and `addCreatedBySomeoneElseComment`. `buildQuery` returns an `Error` for a search it will not store. A `fetchRepos` that returns an `Error` is never cached. The read paths log the failure and return `null` (`getIssue`, `resolveDimensionFieldKey`), `{options: []}` (`listDimensionFields`) or `[]` (`listIssues`).

To time out a request, pass `AbortSignal.timeout(ms)` and check `signal.aborted` when it fails. The server's `fetch` rejects with an `AbortError` whose cause is the `TimeoutError`, so a check for `e.name === 'TimeoutError'` never matches.

### Estimate fields

A service whose fields vary by issue reads them from the live issue, as Azure DevOps does. `resolveDimensionFieldKey` then returns `usableFieldIds`, the fields that issue accepts. `pickDimensionField` skips a saved mapping whose field is not in that list, and the push quietly falls back to a comment. That is how a field turned off in the service stops being used. So drop an id only after a read that says the field is gone. If the read fails, with a 429 or a timeout, keep the id: the push then fails with the service's own error instead of commenting and reporting success.

A push that writes a `field` or `label` must add the service to that target in [`EstimatePushResult.ts`](../../packages/server/postgres/types/EstimatePushResult.ts). Set `helpUrl` on the listing to a doc about a field the service knows is missing, even when other fields are listed.

## Client capabilities

| Capability | What it powers | How to build it | Example |
| --- | --- | --- | --- |
| `scoping` | The Sprint Poker scope tab. Required for task services | `makeScopingResults` with a Relay query for your search field, plus a search-meta codec (see [The scope tab](#the-scope-tab)) | `linear/LinearScopingResultsAdapter.tsx` and `linear/linearSearchMeta.ts`, or `jiraServer/JiraServerScopingResultsAdapter.tsx` for a REST API with page cursors |
| `settings` | Extra controls under the service's row on the integrations page | a `Panel` component | `azureDevOps/AzureDevOpsProjectAccessPanel.tsx` |

The scope tab needs GraphQL fields to read from. As Azure DevOps does, add:

- a `<service>` field on [`TeamMemberIntegrations.graphql`](../../packages/server/graphql/public/typeDefs/TeamMemberIntegrations.graphql) that returns a `<Service>Integration` type holding your search and list fields. A search field returns a connection. `connectionFromTasks` pages by date and cuts the list to `first`, so for an API that pages by number, build the connection yourself as `JiraServerIntegration.issues` does
- a `types/<Service>Integration.ts` resolver that exports `<Service>IntegrationSource`, and a codegen mapper for it
- a `<service>: (source) => source` entry in `types/TeamMemberIntegrations.ts`

Only the team member themselves can reach `TeamMember.integrations` (see `permissions.ts`). Give each search and list field its own `isUserViewer('source.userId')` rule there too, as `AzureDevOpsIntegration.workItems` has, and read the team and user ids from the source, never from arguments.

### The scope tab

`ScopingCapability` in [`ClientIntegrationDefinition.ts`](../../packages/client/integrations/platform/ClientIntegrationDefinition.ts) lists every optional part. The ones most services need:

- `FilterMenu` and `currentFilters` to filter by project.
- `filterChipLabel` names one saved filter in the search history. When the values are ids that need a lookup to read, `savedFiltersLabel` labels the whole set instead, for example as a count. The history keeps only searches with text: `usePersistScopingQuery` never saves a filter-only search.
- `NewRecordInput` creates an issue from the tab. It needs a `handle<Service>CreateIssue` handler in `mutations/handlers/`, called from both updaters in `CreateTaskMutation.ts`, and a `get<Service>…Conn` getter in `mutations/connections/` whose arguments match the adapter's `@connection` arguments exactly. Otherwise the new issue never shows in the results. Type the handler with a plain `RecordProxy` and check values with `typeof`, so both updaters can call it without a cast.

### Drawer sources

A service with `issueList` is also a source for standup drafts. Besides `ServiceEnum.graphql`, it needs:

- in `packages/client/components/TeamPrompt/WorkDrawer/inspirationSources.ts`: its kinds, an id array in `InspirationSourceSettings`, and their defaults
- a case in `buildInspirationSearchQuery.ts`
- a filter bar branch and its fragment spread in `InspirationSourcePopover.tsx`. Nothing checks this one, so a source can ship without a filter
- its place in the popularity order mocked in `__tests__/listInspirationSources.test.ts`

The `searchQuery` that `buildInspirationSearchQuery` writes and `listIssues` parses has no shared type. Pin its shape with the same JSON literal in a client test and a server test.

Filter bars read the service's repo list. Pass a list whose array stays the same between renders, such as `findIntegrationService(services, key)?.repos` (see `azureDevOpsSharedProjects.ts`): `useFilteredItems` re-renders forever when it gets a new array each time. A saved id can stop matching a repo once it is archived, deleted or no longer shared, and `repos` is `null` while a fetch fails and `[]` when the service is not connected. Show a saved id with no match as a row the person can clear, rather than dropping it.

## The linked task

- **What the task row stores.** `TaskIntegration<Service>` in [`TaskIntegration.d.ts`](../../packages/client/shared/types/TaskIntegration.d.ts) is the `integration` column for your service. The script stores a `repoId` and an `issueId`. Change them to whatever your service needs to find the issue again.
- **The integration hash.** This is the key a client sends back to say which issue it means. Build and split it with `shared/<Service>IssueId.ts`. If the service calls them tasks or items, rename the codec and its parts to match. `parseIntegrationHash` must return `null` for anything it did not produce, because the conformance suite feeds it junk. Check the characters of each part too, as the generated codec does: the ids end up in REST paths, and `encodeURIComponent` leaves `..` as it is.
- **The issue type.** Add `<Service>Issue implements TaskIntegration` in `packages/server/graphql/public/typeDefs/`, plus a resolver file in `packages/server/graphql/public/types/` and a codegen mapper. Its `__isTypeOf` must test a `service` field, as `AzureDevOpsWorkItem`'s does: a test on field names alone, like `JiraIssue`'s, claims any source that has those names. Its `id` should be the integration hash, which the scope tab uses as `serviceTaskId`. `getIssue` returns its source. `AzureDevOpsWorkItem`, `ClickUpTask` and `JiraServerIssue` are written by hand. Each reads its issues in a `load<Service>Issues.ts` listed in [`loadIssues.ts`](../../packages/server/integrations/platform/loadIssues.ts), and every caller loads one with `dataLoader.get('integrationIssue').load({teamId, integration})`, which batches the reads per connection. The source must carry `service`: the loader returns every service's issues, and callers tell them apart by it. A loader for anything else the service reads goes in a `packages/server/dataloader/<service>Loaders.ts` spread into `RootDataLoader.ts`. Every function that file exports becomes a loader, so keep helpers elsewhere. GitHub, GitLab and Linear issues are stitched in from those services' own GraphQL APIs.
- **Places that still check the issue type.** These show nothing for a new service until you add a case to each:
  - `packages/client/components/IntegratedTaskContent.tsx`
  - `packages/client/components/TaskIntegrationLink.tsx`
  - `packages/client/components/PokerEstimateHeaderCard.tsx`
  - `packages/client/hooks/useMakeStageSummaries.ts`
  - `packages/client/modules/email/components/SummaryEmail/ExportToCSV.tsx`
  - `packages/client/mutations/CreateTaskMutation.ts`
  - `packages/client/mutations/CreateTaskIntegrationMutation.ts`, in three spots: the optimistic fields map, the fragment and the alias spread. The map is `Partial`, so a missing entry quietly drops the optimistic update

  `TaskIntegrationLink.tsx` also needs a `TaskIntegrationLinkIntegration<Service>` fragment spread with `@relay(mask: false) @alias`. These files merge every service's fragment into one selection, so a field named like a sibling's needs the same type (`url: String!`) or an alias, as `jiraUrl` and `ghUrl` are. Otherwise `pnpm relay:build` fails, calling the field ambiguous.
- **Optional lists.** `packages/client/modules/userDashboard/components/OrgIntegrations/RemoveIntegrationProviderDialog.tsx` names a service it does not list by its key with a capital first letter (`azureDevOps` becomes "AzureDevOps"), and the retro demo in `packages/client/modules/demo/initDB.ts` seeds only the services it lists.

## Auth

- **OAuth2** is what the script sets up. On the server, `<Service>OAuth2Manager` exchanges and refreshes tokens; it is registered in [`createOAuth2Manager.ts`](../../packages/server/integrations/platform/createOAuth2Manager.ts). Return the person's id on the service from `authorize` when the API has one. A service that grants no scopes returns `scopes: ''`. When its tokens never expire, have `refresh` return an `Error`, as `GitHubOAuth2Manager` does. On the client, `<Service>ClientManager` opens the popup. The `/auth/:provider` callback route is shared, so it needs no change.
- **Revoked access.** A token that never expires is never refreshed, so no failed refresh tells Parabol that someone revoked it. When the service rejects a token as revoked, call `deactivateTeamMemberIntegrationAuthFamily(auth)` from `packages/server/postgres/queries/`. The service then shows as disconnected, so the person can connect again instead of watching every call fail.
- **Other strategies** need their own code in [`addTeamMemberIntegrationAuth.ts`](../../packages/server/graphql/public/mutations/addTeamMemberIntegrationAuth.ts): Jira Server uses OAuth1, and Azure DevOps uses PKCE and resolves its own auth. Personal access tokens are not supported yet: `addTeamMemberIntegrationAuth` does not store them, so a PAT service needs its own branch there.
- **Where credentials come from.** The instance-wide provider comes from `.env` through [`primeIntegrations.ts`](../../scripts/toolboxSrc/primeIntegrations.ts). Teams and orgs can add their own with the `addIntegrationProvider` mutation. A service shows as available when one of these exists.
- **Extra auth data.** If the auth row stores more than tokens, add its shape to `IntegrationAuthMetaByService` in `packages/server/postgres/types/index.d.ts`.
- **Trust.** Never trust what the client says about scopes or team ids; work them out on the server. `CreateTaskParams.integrationRepoId` comes from the client too, so check it before it goes into a REST path. Permission checks belong in `permissions.ts`, not in resolvers.

## Chat tools

A chat tool such as Slack, Mattermost or Microsoft Teams is an integration like any other: a server definition, a client definition and shared meta, each registered once. What makes it a chat tool is the `notify` capability on both sides. It connects through the same `addIntegration` mutation and disconnects through `removeIntegration`, so it needs no mutation of its own.

A person's connection is a login (an `Integration` row), and a `NotificationChannel` row says where it posts for a team, or by default for an organization. Which events a person gets are their choice in `NotificationPreference`. The settings pages and the in-meeting prompts read all of this through the registries, so a registered chat tool shows up in them without further work.

On the server, extend [`NotifierIntegrationDefinition`](../../packages/server/integrations/platform/NotifierIntegrationDefinition.ts) and register the definition in [`notifierRegistry.ts`](../../packages/server/integrations/platform/notifierRegistry.ts), which `registry.ts` includes. Keep its imports light: sending a notification loads that file, and it must not pull in the issue trackers or the GraphQL schema. `NotifyCapability` in `ServerIntegrationDefinition.ts` says what each function takes:

| Function | What it does | Example |
| --- | --- | --- |
| `loadNotifiers` | Returns one notifier per place the tool posts an event for a team. Get the places from `loadNotifyTargets`, which finds each member's channel, checks they want the event there and posts to each place once | `slack/SlackServerIntegration.ts` |
| `getConnectionName` | Names a connection in the settings: a workspace, the host a webhook posts to, or the channel a plugin linked | `mattermost/MattermostServerIntegration.ts` |
| `getDirectChannelId` | The channel that reaches a login's owner alone. Leave it out for a tool that can only post to a channel. With it, a timer running out is sent to the member directly, and `sendNotificationToUser` is required | `slack/SlackServerIntegration.ts` |
| `getFirstChannelId` | The channel a team starts posting to when someone connects from it, given the one they picked while signing in. Leave it out for a webhook | `slack/SlackServerIntegration.ts` |

The two auth strategies differ only in how a connection is made:

- **OAuth2** (Slack). Add an OAuth2 manager as for any other service. A login is whatever the tool hands a token out for, so return that from `authorize` as `providerUserId`: Slack gives one bot token per workspace, so its login is the workspace. Return the channel the person picked during consent as `pickedChannelId`. The client definition's `connect` opens the popup, and its `notify.fetchChannels` lists the channels a connection can post to.
- **Webhook** (Mattermost, Microsoft Teams). There is no sign-in, so the client definition's `connect` returns `false` and its `notify.webhook` says where to find the URL. The settings page saves the URL as a team's provider with `addIntegrationProvider`, then turns it on with `addIntegration`.

Mattermost has a second kind of login: a channel the Parabol plugin on a Mattermost server linked to a team. The plugin calls `linkMattermostChannel`, which saves a login for that one channel (the channel's id as `providerUserId`, the token the plugin gave for it as `accessToken`) under the server's `sharedSecret` provider, and makes it the linker's Mattermost channel for the team. Like a webhook it posts to one channel only, so it keeps posting after its owner leaves the team, and `unlinkMattermostChannel` stops it for everyone on the team. The plugin reads the team's links from `MattermostIntegrationService.linkedChannelIds`, and its settings change the viewer's own events with `setNotificationWay`, which [`permissions.ts`](../../packages/server/graphql/public/permissions.ts) lets the plugin call for its own way and a team.

On the client, add the definition to [`registry.ts`](../../packages/client/integrations/platform/registry.ts) after the existing chat tools.

Each chat tool is also a way to be notified, and that list is spelled out per service. Add the service to:

- `NotificationWayEnum`, in `NotificationWayEnum.graphql` and in a migration, which also widens the `NotificationChannel_chat_service` check
- `NotifierService` in `packages/client/shared/integrations/IntegrationMeta.ts`
- [`notificationEventWays.ts`](../../packages/server/notifications/notificationEventWays.ts), for each event it can deliver
- a `<Service>IntegrationService.graphql` that implements `IntegrationService & NotifierIntegrationService`, with its name in `TYPENAME_BY_SERVICE` and its codegen mapper
- on the Notifications page: `notificationWays.ts` and `NotificationWayIcon.tsx`

The conformance suites check most of these for every definition that has a `notify` capability.

## Testing

The conformance suites run against every registered integration, so a new one is covered as soon as it is registered.

- The server suite ([`conformance.test.ts`](../../packages/server/integrations/platform/__tests__/conformance.test.ts)) checks that the definition:
  - matches its registry key and its shared meta
  - implements every task capability
  - has an OAuth2 manager in `createOAuth2Manager.ts`, or resolves its own auth
  - returns `null` from `parseIntegrationHash` for junk input
  - handles an empty search, and rejects search meta it does not know
  - grants `repoAccess` to the same repo type it lists, which `pnpm typecheck` checks
  - can push an estimate as a comment
  - is a `ServiceEnum` source if it lists issues
  - keeps the GraphQL service enums, the stored task services and the registry in sync, which `pnpm typecheck` checks
- The client suite ([`conformance.test.ts`](../../packages/client/integrations/platform/__tests__/conformance.test.ts)) checks that the definition:
  - matches its shared meta
  - ships a scoping tab exactly when it is a task service
  - has a logo no other service uses

Put tests for your own code in `integrations/<service>/__tests__/` on each side, and mock the service instead of calling it. Before a run, `pnpm test:server` resets a couple of tables and turns off one trigger in the database named in `.env`, so point it at a development database. Unit tests that mock the service can skip that setup. Skipping it also skips loading `.env`, so load it yourself from the repo root:

```sh
set -a && . ./.env && set +a
pnpm --filter parabol-server exec jest --globalSetup='' --globalTeardown='' server/integrations/<service>
```

## Example integrations

- **Linear**: the smallest complete task integration, using OAuth2.
- **Azure DevOps**: a REST API with every capability, including `repoAccess`.
- **ClickUp**: a cloud REST API with OAuth tokens that never expire.
- **GitHub**: pushes estimates as labels.
- **Google Calendar (`gcal`)**: not a task integration. It only lists events for the drawers.

One naming trap: [`integrations/jira/JiraServerIntegration.ts`](../../packages/server/integrations/jira/JiraServerIntegration.ts) is the server definition for Jira Cloud. Jira Server / Data Center is [`integrations/jiraServer/JiraServerServerIntegration.ts`](../../packages/server/integrations/jiraServer/JiraServerServerIntegration.ts).

## Before you open a pull request

Run `pnpm typecheck`, both conformance suites and `pnpm exec biome check`. Then connect the service in the app and push a task to it. Include a screenshot of the integrations page and of the pushed task in the pull request.
