import type {UseMutationConfig} from 'react-relay'
import type {Disposable, MutationParameters} from 'relay-runtime'
import type useCreateUserAssetUploadMutation from '../../../mutations/useCreateUserAssetUploadMutation'
import type useFinishUserAssetUploadMutation from '../../../mutations/useFinishUserAssetUploadMutation'
import type {FileUploadTargetType} from '../../../shared/tiptap/extensions/FileUploadBase'
import GraphQLServerError from '../../../utils/relay/GraphQLServerError'
import {putFileWithProgress} from './putFileWithProgress'
import {UploadCanceledError} from './UploadCanceledError'
import type {UploadProgressUpdate} from './uploadProgressStore'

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

const RELEASE_RETRY_DELAYS_MS = [500, 1500, 3000]

const releaseCanceledUpload = async (
  finishUpload: DirectUploadMutations['finishUpload'],
  token: string
) => {
  for (const delayMs of [0, ...RELEASE_RETRY_DELAYS_MS]) {
    if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs))
    const finishError = await commitAsPromise(finishUpload, {token}).then(
      () => null,
      (error: Error) => error
    )
    const isStillSending =
      finishError instanceof GraphQLServerError && finishError.code === 'CONFLICT'
    if (!isStillSending) break
  }
  throw new UploadCanceledError()
}

interface UploadControls {
  signal?: AbortSignal
  onProgress?: (update: UploadProgressUpdate) => void
}

const uploadFileDirectly = async (
  {createUpload, finishUpload}: DirectUploadMutations,
  file: File,
  pageId: string,
  {signal, onProgress}: UploadControls
) => {
  const {createUserAssetUpload} = await commitAsPromise(createUpload, {
    pageId,
    name: file.name,
    contentType: file.type,
    size: file.size
  }).catch((error: Error) => {
    if (signal?.aborted) throw new UploadCanceledError()
    const isUnavailable =
      !(error instanceof GraphQLServerError) || error.code === 'SERVICE_UNAVAILABLE'
    throw isUnavailable ? new DirectUploadUnavailableError(error.message) : error
  })
  const {url, headers, token} = createUserAssetUpload
  if (signal?.aborted) return releaseCanceledUpload(finishUpload, token)
  const res = await putFileWithProgress({
    url,
    headers: Object.fromEntries(headers.map(({name, value}) => [name, value])),
    file,
    signal,
    onProgress: (loaded, total) => onProgress?.({phase: 'sending', loaded, total})
  }).catch((error: Error) => error)
  if (signal?.aborted || res instanceof UploadCanceledError) {
    return releaseCanceledUpload(finishUpload, token)
  }
  if (res instanceof Error || !res.ok) {
    const finished = await commitAsPromise(finishUpload, {token}).catch(() => null)
    if (finished) return finished.finishUserAssetUpload.url
    if (res instanceof Error) throw new DirectUploadUnavailableError(res.message)
    if (signal?.aborted) throw new UploadCanceledError()
    throw new Error(`The upload failed (${res.status}). Please try again`)
  }
  onProgress?.({phase: 'finishing'})
  const {finishUserAssetUpload} = await commitAsPromise(finishUpload, {token})
  return finishUserAssetUpload.url
}

interface UserFileUpload extends UploadControls {
  file: File
  pageId: string
  graphQLSizeLimit: number
}

export const uploadUserFile = async (
  directUpload: DirectUploadMutations,
  {file, pageId, graphQLSizeLimit, ...controls}: UserFileUpload,
  uploadWithGraphQL: () => Promise<string>
) => {
  try {
    return await uploadFileDirectly(directUpload, file, pageId, controls)
  } catch (error) {
    if (!(error instanceof DirectUploadUnavailableError)) throw error
    if (controls.signal?.aborted) throw new UploadCanceledError()
    if (file.size > graphQLSizeLimit) {
      throw new Error(
        `The upload didn't finish. Check your connection, or try a file up to ${graphQLSizeLimit / 1_000_000} MB`
      )
    }
    controls.onProgress?.({phase: 'uploading'})
    return uploadWithGraphQL()
  }
}
