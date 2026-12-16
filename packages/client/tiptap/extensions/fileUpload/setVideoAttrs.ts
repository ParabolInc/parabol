import type {Editor} from '@tiptap/core'
import type {FileBlockAttrs} from '../../../shared/tiptap/extensions/FileBlockBase'
import {getAttrsUpdateBySrc} from '../fileBlock/getAttrsUpdateBySrc'

export const setVideoAttrs = (
  editor: Editor,
  videoSrcs: readonly string[],
  attrs: Pick<FileBlockAttrs, 'poster' | 'aspectRatio'>
) => {
  const tr = getAttrsUpdateBySrc(editor, ['fileBlock'], videoSrcs, attrs)
  if (tr) editor.view.dispatch(tr.setMeta('addToHistory', false))
}
