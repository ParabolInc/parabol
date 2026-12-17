import {useSyncExternalStore} from 'react'
import {getLocalPoster, subscribeToUploadProgress} from '../fileUpload/uploadProgressStore'

export const useLocalPoster = (videoSrc: string) =>
  useSyncExternalStore(subscribeToUploadProgress, () => getLocalPoster(videoSrc))
