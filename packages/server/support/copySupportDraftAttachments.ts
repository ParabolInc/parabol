import type {JSONContent} from '@tiptap/core'
import {GraphQLError} from 'graphql'
import appOrigin from '../appOrigin'
import type AuthToken from '../database/types/AuthToken'
import type {DataLoaderWorker} from '../graphql/graphql'
import {getUnscopedAssetError} from '../graphql/public/applyScopeDirective'
import {hostUserAsset} from '../graphql/public/mutations/helpers/hostUserAsset'
import {getUserId} from '../utils/authorization'
import {mapInBatches} from '../utils/mapInBatches'
import getSupportAttachmentNodes from './getSupportAttachmentNodes'
import parseSupportAssetSrc from './parseSupportAssetSrc'
import SupportThreadId from './SupportThreadId'

const COPIES_AT_A_TIME = 3

const notInOwnFolder = () =>
  new GraphQLError('An attachment is not in the sender’s own folder', {
    extensions: {code: 'INTERNAL_SERVER_ERROR'}
  })

const parseDraftSrc = (draftSrc: string) => {
  const draftAsset = parseSupportAssetSrc(draftSrc)
  if (draftAsset?.scope !== 'User') throw notInOwnFolder()
  return {ownerId: draftAsset.scopeCode, name: draftAsset.name}
}

const getDraftSrcs = (content: JSONContent) => [
  ...new Set(getSupportAttachmentNodes(content).map(({attrs}) => String(attrs?.src)))
]

export const toSupportThreadContent = (content: JSONContent, threadId: number) => {
  const folderCode = SupportThreadId.toFolderCode(threadId)
  const threadContent: JSONContent = JSON.parse(JSON.stringify(content))
  getSupportAttachmentNodes(threadContent).forEach((node) => {
    const {name} = parseDraftSrc(String(node.attrs?.src))
    node.attrs = {...node.attrs, src: `${appOrigin}/assets/Support/${folderCode}/assets/${name}`}
  })
  return threadContent
}

export default async function copySupportDraftAttachments(
  content: JSONContent,
  threadId: number,
  context: {authToken: AuthToken; dataLoader: DataLoaderWorker}
): Promise<JSONContent> {
  const {authToken, dataLoader} = context
  const tokenError = getUnscopedAssetError(authToken)
  if (tokenError) throw tokenError
  const viewerId = getUserId(authToken)
  const draftSrcs = getDraftSrcs(content)
  if (draftSrcs.some((draftSrc) => parseDraftSrc(draftSrc).ownerId !== viewerId)) {
    throw notInOwnFolder()
  }
  const threadContent = toSupportThreadContent(content, threadId)
  const folderCode = SupportThreadId.toFolderCode(threadId)
  await mapInBatches(draftSrcs, COPIES_AT_A_TIME, (draftSrc) =>
    hostUserAsset(new URL(draftSrc), authToken, 'Support', folderCode, dataLoader, null)
  )
  return threadContent
}
