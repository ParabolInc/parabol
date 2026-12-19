import ms from 'ms'
import getKysely from 'parabol-server/postgres/getKysely'
import getRedis from 'parabol-server/utils/getRedis'
import {Logger} from 'parabol-server/utils/Logger'
import {FAILED_JOB_PENALTY} from './getEmbedderJobPriority'

const requeueStalledJobs = async () => {
  const pg = getKysely()
  const ids = await pg
    .updateTable('EmbeddingsJobQueueV2')
    .set((eb) => ({
      state: 'queued',
      startAt: null,
      retryCount: eb('retryCount', '+', 1),
      stateMessage: 'stalled',
      priority: eb('priority', '+', FAILED_JOB_PENALTY)
    }))
    .where('startAt', '<', new Date(Date.now() - ms('5m')))
    .where('state', '=', 'running')
    .returning('id')
    .execute()
  if (ids.length > 0) {
    await getRedis().publish('embeddingsJobAdded', '')
  }
}

export const resetStalledJobs = () => {
  setInterval(() => {
    requeueStalledJobs().catch((error) =>
      Logger.error('Could not requeue stalled embedder jobs', error)
    )
  }, ms('5m')).unref()
}
