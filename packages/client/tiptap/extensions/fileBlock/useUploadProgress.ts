import {useSyncExternalStore} from 'react'
import {getUploadProgress, subscribeToUploadProgress} from '../fileUpload/uploadProgressStore'

export const useUploadProgress = (src: string) =>
  useSyncExternalStore(subscribeToUploadProgress, () => getUploadProgress(src))
