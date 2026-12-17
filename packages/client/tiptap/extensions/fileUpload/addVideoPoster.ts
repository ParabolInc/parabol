import type {Editor} from '@tiptap/core'
import type {VideoFrame} from './captureVideoFrame'
import {setVideoAttrs} from './setVideoAttrs'

export const addVideoPoster = async (
  editor: Editor,
  frameCapture: Promise<VideoFrame | null>,
  hostedVideoSrc: string,
  uploadImage: (image: File) => Promise<string>
) => {
  const frame = await frameCapture
  if (!frame) return
  const poster = await uploadImage(frame.image).catch(() => null)
  if (poster) setVideoAttrs(editor, [hostedVideoSrc], {poster})
}
