// This file makes sure that when content gets pasted, the assets get uploaded to the server
import type {Editor} from '@tiptap/core'
import {useEffect, useReducer, useRef} from 'react'
import type {AssetScopeEnum} from '../../../__generated__/useEmbedUserAssetMutation.graphql'
import useAtmosphere from '../../../hooks/useAtmosphere'
import {GQLID} from '../../../utils/GQLID'
import {getUpload, subscribeToUploads} from '../fileUpload/uploadRegistry'
import {clearEmbedEntries, getEmbedStatus, requestEmbed, subscribe} from './embedManager'
import {getParabolAssetPath} from './getParabolAssetPath'
import {isLoadableEmbedSrc} from './isLoadableEmbedSrc'
import {isLocalEmbedSource} from './localEmbedSources'

export type EmbedPhase = 'uploading' | 'adding' | 'hosted' | 'inline' | 'external'

const getScopeCode = (scopeKey: string, assetScope: AssetScopeEnum) => {
  switch (assetScope) {
    case 'Page':
      return String(GQLID.fromKey(scopeKey)[0])
    case 'Support':
    case 'SupportNote':
      return scopeKey.slice(scopeKey.indexOf(':') + 1)
    default:
      return scopeKey
  }
}

const decodePathSegment = (segment: string) => {
  try {
    return decodeURIComponent(segment)
  } catch {
    return null
  }
}

const getIsHosted = (src: string, scopeKey: string, assetScope: AssetScopeEnum) => {
  const assetPath = getParabolAssetPath(src)
  if (!assetPath) return false
  const [, root, scope, scopeCode] = assetPath.split('/').map(decodePathSegment)
  return (
    root === 'assets' && scope === assetScope && scopeCode === getScopeCode(scopeKey, assetScope)
  )
}

export const getEmbedPhase = (
  src: string,
  scopeKey: string,
  assetScope: AssetScopeEnum
): EmbedPhase => {
  if (src.startsWith('blob:')) return 'uploading'
  if (src.startsWith('data:')) return 'inline'
  if (getIsHosted(src, scopeKey, assetScope)) return 'hosted'
  if (isLocalEmbedSource(src)) return 'adding'
  return 'external'
}

export const useEmbedNewUserAsset = (
  src: string,
  scopeKey: string,
  assetScope: AssetScopeEnum,
  editor: Editor
) => {
  const atmosphere = useAtmosphere()
  const embedPhase = getEmbedPhase(src, scopeKey, assetScope)

  // Subscribe to embed status changes so React re-renders when status updates
  // (e.g., when an embed transitions to 'error' after all retries fail).
  const [, forceRender] = useReducer((c: number) => c + 1, 0)
  useEffect(() => subscribe(forceRender), [])
  const embedStatus = getEmbedStatus(src)

  // Clear embed entries when navigating to a different page
  const prevScopeKeyRef = useRef(scopeKey)
  useEffect(() => {
    if (prevScopeKeyRef.current !== scopeKey) {
      clearEmbedEntries()
      prevScopeKeyRef.current = scopeKey
    }
  }, [scopeKey])

  const isUploading = embedPhase === 'uploading'
  const isAdding = embedPhase === 'adding'
  useEffect(() => (isUploading ? subscribeToUploads(forceRender) : undefined), [isUploading])
  const isUploadFailed = isUploading && getUpload(src)?.status === 'failed'
  const isReadOnly = !editor.isEditable
  // the server re-hosts page assets as the user who added them
  const isHostedByServer = assetScope === 'Page'
  const isEmbedDone = embedStatus === 'success'
  // a box copies a src again only when another box's copy finished it; its own finished copy is never repeated
  const requestedSrcsRef = useRef(new Set<string>())
  useEffect(() => {
    if (isHostedByServer || isReadOnly || !src || !isAdding) return
    if (isEmbedDone && requestedSrcsRef.current.has(src)) return
    if (requestEmbed(src, assetScope, scopeKey, atmosphere, editor)) {
      requestedSrcsRef.current.add(src)
    }
  }, [isAdding, src, isReadOnly, isEmbedDone])

  // the server never hosts for an anonymous editor or borrows anyone else's quota, so their additions stay external
  const isSignInRequired = isHostedByServer && isAdding && !atmosphere.authObj
  const embedError = isAdding && !isSignInRequired && embedStatus === 'error'
  const isPending =
    (isAdding || (isUploading && !isUploadFailed)) && !isSignInRequired && !embedError
  return {isPending, embedError, isSignInRequired, isBlocked: !isLoadableEmbedSrc(src)}
}
