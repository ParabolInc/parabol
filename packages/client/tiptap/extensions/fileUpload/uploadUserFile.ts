import type {UseMutationConfig} from 'react-relay'
import type {Disposable, MutationParameters} from 'relay-runtime'
import type useCreateUserAssetUploadMutation from '../../../mutations/useCreateUserAssetUploadMutation'
import type useFinishUserAssetUploadMutation from '../../../mutations/useFinishUserAssetUploadMutation'
import type {FileUploadTargetType} from '../../../shared/tiptap/extensions/FileUploadBase'
import GraphQLServerError from '../../../utils/relay/GraphQLServerError'

export interface DirectUploadMutations {
  createUpload: ReturnType<typeof useCreateUserAssetUploadMutation>[0]
  finishUpload: ReturnType<typeof useFinishUserAssetUploadMutation>[0]
}

class DirectUploadUnavailableError extends Error {}

const commitAsPromise = <TMutation extends MutationParameters>(
  execute: (config: UseMutationConfig<TMutation>) => Disposable,
  variables: TMutation['variables']
) =>
  new Promise<TMutation['response']>((resolve, reject) => {
    execute({
      variables,
      onCompleted: (response, errors) => {
        if (errors?.length) reject(new GraphQLServerError(errors))
        else resolve(response)
      },
      onError: reject
    })
  })

export const canUploadDirectly = (file: File, targetType: FileUploadTargetType) =>
  targetType === 'file' && file.type !== '' && !file.type.startsWith('image/')

const uploadFileDirectly = async (
  {createUpload, finishUpload}: DirectUploadMutations,
  file: File,
  pageId: string
) => {
  const {createUserAssetUpload} = await commitAsPromise(createUpload, {
    pageId,
    name: file.name,
    contentType: file.type,
    size: file.size
  }).catch((error: Error) => {
    const isUnavailable =
      !(error instanceof GraphQLServerError) || error.code === 'SERVICE_UNAVAILABLE'
    throw isUnavailable ? new DirectUploadUnavailableError(error.message) : error
  })
  const {url, headers, token} = createUserAssetUpload
  const res = await fetch(url, {
    method: 'PUT',
    headers: Object.fromEntries(headers.map(({name, value}) => [name, value])),
    body: file
  }).catch((error: Error) => error)
  if (res instanceof Error || !res.ok) {
    const finished = await commitAsPromise(finishUpload, {token}).catch(() => null)
    if (finished) return finished.finishUserAssetUpload.url
    if (res instanceof Error) throw new DirectUploadUnavailableError(res.message)
    throw new Error(`The upload failed (${res.status}). Please try again`)
  }
  const {finishUserAssetUpload} = await commitAsPromise(finishUpload, {token})
  return finishUserAssetUpload.url
}

interface UserFileUpload {
  file: File
  pageId: string
  graphQLSizeLimit: number
}

export const uploadUserFile = async (
  directUpload: DirectUploadMutations,
  {file, pageId, graphQLSizeLimit}: UserFileUpload,
  uploadWithGraphQL: () => Promise<string>
) => {
  try {
    return await uploadFileDirectly(directUpload, file, pageId)
  } catch (error) {
    if (!(error instanceof DirectUploadUnavailableError)) throw error
    if (file.size > graphQLSizeLimit) {
      throw new Error(
        `The upload didn't finish. Check your connection, or try a file up to ${graphQLSizeLimit / 1_000_000} MB`
      )
    }
    return uploadWithGraphQL()
  }
}
