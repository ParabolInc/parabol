import {CipherId} from '../utils/CipherId'

const ENTITY = 'supportThread'

const SupportThreadId = {
  join: (dbId: number) => CipherId.toClient(dbId, ENTITY),
  split: (id: string): number | null => {
    const [dbId, , entity] = CipherId.fromClient(id)
    return entity === ENTITY && dbId !== -1 ? dbId : null
  }
}

export default SupportThreadId
