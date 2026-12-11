import type DataLoader from 'dataloader'
import * as aiLoaderMakers from './aiLoaderMakers'
import * as atlassianLoaders from './atlassianLoaders'
import * as azureDevOpsLoaders from './azureDevOpsLoaders'
import * as clickUpLoaders from './clickUpLoaders'
import * as customLoaderMakers from './customLoaderMakers'
import DataLoaderCache from './DataLoaderCache'
import * as foreignKeyLoaderMakers from './foreignKeyLoaderMakers'
import * as freshAuthLoaders from './freshAuthLoaders'
import * as githubLoaders from './githubLoaders'
import * as integrationAuthLoaders from './integrationAuthLoaders'
import * as integrationDimensionFieldMapLoaders from './integrationDimensionFieldMapLoaders'
import * as integrationIssueLoaders from './integrationIssueLoaders'
import * as integrationSearchQueryLoaders from './integrationSearchQueryLoaders'
import * as integrationUsageLoaders from './integrationUsageLoaders'
import * as jiraServerLoaders from './jiraServerLoaders'
import * as notificationSettingLoaders from './notificationSettingLoaders'
import * as pageLoaderMakers from './pageLoaderMakers'
import * as pollLoaders from './pollsLoaders'
import * as primaryKeyLoaderMakers from './primaryKeyLoaderMakers'
import * as reportLoaderMakers from './reportLoaderMakers'
import * as supportLoaderMakers from './supportLoaderMakers'
import * as teamLoaderMakers from './teamLoaderMakers'

interface LoaderDict {
  [loaderName: string]: DataLoader<any, any>
}

// Register all loaders
const loaderMakers = {
  ...aiLoaderMakers,
  ...pageLoaderMakers,
  ...teamLoaderMakers,
  ...primaryKeyLoaderMakers,
  ...foreignKeyLoaderMakers,
  ...customLoaderMakers,
  ...atlassianLoaders,
  ...jiraServerLoaders,
  ...githubLoaders,
  ...freshAuthLoaders,
  ...integrationAuthLoaders,
  ...integrationDimensionFieldMapLoaders,
  ...integrationIssueLoaders,
  ...integrationSearchQueryLoaders,
  ...integrationUsageLoaders,
  ...notificationSettingLoaders,
  ...pollLoaders,
  ...azureDevOpsLoaders,
  ...clickUpLoaders,
  ...reportLoaderMakers,
  ...supportLoaderMakers
} as const

export type LoaderTypes = typeof loaderMakers
export type Loaders = keyof LoaderTypes

export type AllPrimaryLoaders = keyof typeof primaryKeyLoaderMakers

export type RegisterDependsOn = (primaryLoaders: AllPrimaryLoaders | AllPrimaryLoaders[]) => void

// TODO move this to its own package
interface GenericDataLoader<TLoaders, TPrimaryLoaderNames> {
  clearAll(pkLoaderName: TPrimaryLoaderNames | TPrimaryLoaderNames[]): void
  get<LoaderName extends keyof TLoaders, Loader extends TLoaders[LoaderName]>(
    loaderName: LoaderName
  ): Loader extends (...args: any[]) => any ? ReturnType<Loader> : never
}

export type DataLoaderInstance = GenericDataLoader<LoaderTypes, AllPrimaryLoaders>

/**
 * This is the main dataloader
 */
export default class RootDataLoader<
  O extends DataLoader.Options<any, any> = DataLoader.Options<any, any>
> {
  dataLoaderOptions: O
  // casted to any because access to the loaders will results in a creation if needed
  loaders: LoaderDict = {} as any
  dependentLoaders: Record<string, string[]> = {}
  constructor(dataLoaderOptions: O = {} as O) {
    this.dataLoaderOptions = dataLoaderOptions
  }

  clearAll: DataLoaderInstance['clearAll'] = (inPkLoaderName) => {
    const pkLoaderNames = Array.isArray(inPkLoaderName) ? inPkLoaderName : [inPkLoaderName]
    const dependencies = pkLoaderNames.flatMap((pk) => [pk, ...(this.dependentLoaders[pk] ?? [])])
    dependencies.forEach((loaderName) => {
      this.loaders[loaderName]?.clearAll()
    })
  }
  get: DataLoaderInstance['get'] = (loaderName) => {
    let loader = this.loaders[loaderName]
    if (loader) return loader
    const loaderMaker = loaderMakers[loaderName as keyof LoaderTypes]
    const dependsOn: RegisterDependsOn = (inPrimaryLoaders) => {
      const primaryLoaders = Array.isArray(inPrimaryLoaders) ? inPrimaryLoaders : [inPrimaryLoaders]
      primaryLoaders.forEach((primaryLoader) => {
        ;(this.dependentLoaders[primaryLoader] ??= []).push(loaderName)
      })
    }
    loader = (loaderMaker as any)(this, dependsOn)
    this.loaders[loaderName] = loader!
    return loader as any
  }
}

// Important! This is here because otherwise there will be a circular dependency:
// RootDataLoader
// dataLoaderCache
// getInMemoryDataLoader
// publish
// atlassianLoaders
// RootDataLoader

export const dataLoaderCache = new DataLoaderCache(RootDataLoader)
