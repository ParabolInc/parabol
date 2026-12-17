import {CipherId} from '../utils/CipherId'

const ENTITY = 'supportThread'

const toFolderCode = (dbId: number) => String(CipherId.encrypt(dbId))

const SupportThreadId = {
  join: (dbId: number) => CipherId.toClient(dbId, ENTITY),
  split: (id: string): number | null => {
    const [dbId, , entity] = CipherId.fromClient(id)
    return entity === ENTITY && dbId !== -1 ? dbId : null
  },
  toFolderCode,
  fromFolderCode: (folderCode: string): number | null => {
    const dbId = CipherId.decrypt(Number(folderCode))
    return dbId !== -1 && toFolderCode(dbId) === folderCode ? dbId : null
  }
}

export default SupportThreadId
