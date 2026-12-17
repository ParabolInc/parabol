import type {Selectable} from 'kysely'
import {IntegrationProvider} from './pg.d'

interface IntegrationProviderActive extends Selectable<IntegrationProvider> {
  isActive: true
}

interface IntegrationProviderWebhook extends IntegrationProviderActive {
  authStrategy: 'webhook'
  webhookUrl: string
}

interface IntegrationProviderOAuth1 extends IntegrationProviderActive {
  authStrategy: 'oauth1'
  consumerKey: string
  consumerSecret: string
  serverBaseUrl: string
}

interface IntegrationProviderOAuth2 extends IntegrationProviderActive {
  authStrategy: 'oauth2'
  clientId: string
  clientSecret: string
  serverBaseUrl: string
  tenantId: string
}

// Not used yet
interface IntegrationProviderPAT extends IntegrationProviderActive {
  authStrategy: 'pat'
  clientId: string
}

export interface IntegrationProviderMattermostPlugin extends IntegrationProviderActive {
  service: 'mattermost'
  authStrategy: 'sharedSecret'
  serverBaseUrl: string
  sharedSecret: string | null
}

export interface IntegrationProviderMattermostWebhook
  extends Omit<IntegrationProviderWebhook, 'scope'> {
  service: 'mattermost'
  scope: Omit<IntegrationProviderScopeEnum, 'global'>
  scopeGlobal: false
}

export type IntegrationProviderMattermost =
  | IntegrationProviderMattermostPlugin
  | IntegrationProviderMattermostWebhook

export interface IntegrationProviderGcalOAuth2 extends IntegrationProviderOAuth2 {
  service: 'gcal'
}
export interface IntegrationProviderGmeetOAuth2 extends IntegrationProviderOAuth2 {
  service: 'gmeet'
}
export interface IntegrationProviderGitLabOAuth2 extends IntegrationProviderOAuth2 {
  service: 'gitlab'
}

export interface IntegrationProviderGitLabPAT extends IntegrationProviderPAT {
  service: 'gitlab'
}

export interface IntegrationProviderJiraServer extends IntegrationProviderOAuth1 {
  service: 'jiraServer'
}
export interface IntegrationProviderLinear extends IntegrationProviderOAuth2 {
  service: 'linear'
}
export interface IntegrationProviderMSTeams extends IntegrationProviderWebhook {
  service: 'msTeams'
}

export interface IntegrationProviderAzureDevOps extends IntegrationProviderOAuth2 {
  service: 'azureDevOps'
  tenantId: string
}

export interface IntegrationProviderZoomOAuth2 extends IntegrationProviderOAuth2 {
  service: 'zoom'
}

export interface IntegrationProviderJiraOAuth2 extends IntegrationProviderOAuth2 {
  service: 'jira'
}

export interface IntegrationProviderGitHubOAuth2 extends IntegrationProviderOAuth2 {
  service: 'github'
}

export interface IntegrationProviderClickUpOAuth2 extends IntegrationProviderOAuth2 {
  service: 'clickup'
}

export interface IntegrationProviderSlackOAuth2 extends IntegrationProviderOAuth2 {
  service: 'slack'
}

export type TIntegrationProvider =
  | IntegrationProviderMattermost
  | IntegrationProviderGitLabOAuth2
  | IntegrationProviderGitLabPAT
  | IntegrationProviderJiraServer
  | IntegrationProviderAzureDevOps
  | IntegrationProviderMSTeams
  | IntegrationProviderGcalOAuth2
  | IntegrationProviderGmeetOAuth2
  | IntegrationProviderLinear
  | IntegrationProviderZoomOAuth2
  | IntegrationProviderJiraOAuth2
  | IntegrationProviderGitHubOAuth2
  | IntegrationProviderClickUpOAuth2
  | IntegrationProviderSlackOAuth2
