export interface VideoFrame {
  image: File
  aspectRatio: number
}

const FRAME_SECONDS = 1
const MAX_FRAME_SIDE = 1280
const CAPTURE_TIMEOUT_MS = 10_000

const getFrameName = (videoName: string) => `${videoName.replace(/\.[^.]*$/, '')}-poster.jpg`

export const captureVideoFrame = (file: File) =>
  new Promise<VideoFrame | null>((resolve) => {
    const video = document.createElement('video')
    const videoSrc = URL.createObjectURL(file)
    let isSettled = false
    const settle = (frame: VideoFrame | null) => {
      if (isSettled) return
      isSettled = true
      clearTimeout(timeoutId)
      video.removeAttribute('src')
      video.load()
      URL.revokeObjectURL(videoSrc)
      resolve(frame)
    }
    const timeoutId = setTimeout(() => settle(null), CAPTURE_TIMEOUT_MS)
    video.muted = true
    video.playsInline = true
    video.preload = 'auto'
    video.onerror = () => settle(null)
    video.onloadedmetadata = () => {
      video.currentTime = Math.min(FRAME_SECONDS, video.duration / 2) || FRAME_SECONDS
    }
    video.onseeked = () => {
      const {videoWidth, videoHeight} = video
      const context = document.createElement('canvas').getContext('2d')
      if (!videoWidth || !videoHeight || !context) {
        settle(null)
        return
      }
      const scale = Math.min(1, MAX_FRAME_SIDE / Math.max(videoWidth, videoHeight))
      const {canvas} = context
      canvas.width = Math.round(videoWidth * scale)
      canvas.height = Math.round(videoHeight * scale)
      context.drawImage(video, 0, 0, canvas.width, canvas.height)
      const aspectRatio = Math.round((videoWidth / videoHeight) * 10_000) / 10_000
      canvas.toBlob(
        (blob) =>
          settle(
            blob
              ? {
                  image: new File([blob], getFrameName(file.name), {type: 'image/jpeg'}),
                  aspectRatio
                }
              : null
          ),
        'image/jpeg',
        0.8
      )
    }
    video.src = videoSrc
  })
