import dotenv from 'dotenv'
import dotenvExpand from 'dotenv-expand'
import path from 'path'
import getKysely from '../../packages/server/postgres/getKysely'
import {Logger} from '../../packages/server/utils/Logger'
import queryMap from '../../queryMap.json'
import getProjectRoot from '../webpack/utils/getProjectRoot'
import primeIntegrations from './primeIntegrations'
import primeWhatsNew from './primeWhatsNew'
import pushToCDN from './pushToCDN'
import standaloneMigrations from './standaloneMigrations'
import waitForServices from './waitForServices'

const PROJECT_ROOT = getProjectRoot()

const storePersistedQueries = async () => {
  Logger.log('🔗 QueryMap Persistence Started')
  const hashes = Object.keys(queryMap)
  const now = new Date()
  const records = hashes.map((hash) => ({
    id: hash,
    query: queryMap[hash as keyof typeof queryMap],
    createdAt: now
  }))

  const pg = getKysely()
  const res = await pg
    .insertInto('QueryMap')
    .values(records)
    .onConflict((oc) => oc.doNothing())
    .returning('id')
    .execute()
  Logger.log(`🔗 QueryMap Persistence Complete: ${res.length} records added`)
}

const preDeploy = async () => {
  // .env is typically only used in testing prod deploys
  const envPath = path.join(PROJECT_ROOT, '.env')
  const myEnv = dotenv.config({path: envPath})
  dotenvExpand(myEnv)
  Logger.log(`🚀 Predeploy Started v${__APP_VERSION__} sha:${__COMMIT_HASH__}`)
  await waitForServices()
  // first we migrate DBs
  await standaloneMigrations()

  // Then we can prime the DB & CDN. pushToCDN adds the env vars to the client assets
  await Promise.all([storePersistedQueries(), primeIntegrations(), primeWhatsNew(), pushToCDN()])
  await getKysely().destroy()
  Logger.log(`🚀 Predeploy Complete`)
  process.exit()
}

preDeploy()
