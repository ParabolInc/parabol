import {commitMutation} from 'react-relay'
import type {
  AssetScopeEnum,
  useUploadUserAssetMutation as TUploadUserAssetMutation
} from '../../../__generated__/useUploadUserAssetMutation.graphql'
import uploadUserAssetMutation from '../../../__generated__/useUploadUserAssetMutation.graphql'
import type Atmosphere from '../../../Atmosphere'
import type {FileUploadTargetType} from '../../../shared/tiptap/extensions/FileUploadBase'
import getMutationError from '../../../utils/relay/getMutationError'

export type UploadStatus = 'uploading' | 'done' | 'failed'

export interface UploadEntry {
  localSrc: string
  file: File
  targetType: FileUploadTargetType
  status: UploadStatus
  hostedUrl: string | null
  errorMessage: string | null
}

interface UploadInput {
  localSrc: string
  file: File
  targetType: FileUploadTargetType
  assetScope: AssetScopeEnum
  scopeKey: string
}

const uploadsByLocalSrc = new Map<string, UploadEntry>()
const uploadInputsByLocalSrc = new Map<string, UploadInput>()
const pendingUploadsByLocalSrc = new Map<string, Promise<UploadEntry>>()
const heldLocalSrcs = new Set<string>()
const listeners = new Set<() => void>()

const setUpload = (entry: UploadEntry) => {
  uploadsByLocalSrc.set(entry.localSrc, entry)
  listeners.forEach((listener) => listener())
}

const sendUpload = (atmosphere: Atmosphere, input: UploadInput) => {
  const {localSrc, file, targetType, assetScope, scopeKey} = input
  const uploadingEntry: UploadEntry = {
    localSrc,
    file,
    targetType,
    status: 'uploading',
    hostedUrl: null,
    errorMessage: null
  }
  setUpload(uploadingEntry)
  const pendingUpload = new Promise<UploadEntry>((resolve) => {
    const settle = (entry: UploadEntry) => {
      pendingUploadsByLocalSrc.delete(localSrc)
      if (uploadsByLocalSrc.has(localSrc)) setUpload(entry)
      resolve(entry)
    }
    const fail = (errorMessage: string) =>
      settle({...uploadingEntry, status: 'failed', errorMessage})
    commitMutation<TUploadUserAssetMutation>(atmosphere, {
      mutation: uploadUserAssetMutation,
      variables: {file: null, scope: assetScope, scopeKey},
      uploadables: {file},
      onError: (error) => fail(getMutationError(error).message),
      onCompleted: (res, errors) => {
        const errorMessage = errors?.[0]?.message
        if (errorMessage) {
          fail(errorMessage)
          return
        }
        settle({...uploadingEntry, status: 'done', hostedUrl: res.uploadUserAsset.url})
      }
    })
  })
  pendingUploadsByLocalSrc.set(localSrc, pendingUpload)
  return pendingUpload
}

export const startUpload = (atmosphere: Atmosphere, input: UploadInput) => {
  const pendingUpload = pendingUploadsByLocalSrc.get(input.localSrc)
  if (pendingUpload) return pendingUpload
  uploadInputsByLocalSrc.set(input.localSrc, input)
  return sendUpload(atmosphere, input)
}

export const retryUpload = (atmosphere: Atmosphere, localSrc: string) => {
  const pendingUpload = pendingUploadsByLocalSrc.get(localSrc)
  if (pendingUpload) return pendingUpload
  const input = uploadInputsByLocalSrc.get(localSrc)
  if (!input) {
    return Promise.reject(new Error(`No upload to retry for ${localSrc}`))
  }
  return sendUpload(atmosphere, input)
}

export const getUpload = (localSrc: string) => uploadsByLocalSrc.get(localSrc)

export const subscribeToUploads = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const holdUploads = (localSrcs: string[]) => {
  localSrcs.forEach((localSrc) => heldLocalSrcs.add(localSrc))
}

export const forgetUpload = (localSrc: string) => {
  heldLocalSrcs.delete(localSrc)
  uploadInputsByLocalSrc.delete(localSrc)
  if (uploadsByLocalSrc.delete(localSrc)) listeners.forEach((listener) => listener())
}

export const forgetUploadBySrc = (src: string) => {
  const forgottenLocalSrcs = [...uploadsByLocalSrc.values()]
    .filter(
      ({localSrc, hostedUrl}) =>
        !heldLocalSrcs.has(localSrc) && (localSrc === src || hostedUrl === src)
    )
    .map(({localSrc}) => localSrc)
  forgottenLocalSrcs.forEach(forgetUpload)
}
