import type {Transaction} from '@tiptap/pm/state'
import {ReplaceAroundStep, ReplaceStep} from '@tiptap/pm/transform'
import ATTACHMENT_NODE_TYPES from './ATTACHMENT_NODE_TYPES'

const getInsertedAttachmentSrcs = (transactions: readonly Transaction[]) => {
  const insertedSrcs = new Set<string>()
  transactions.forEach((tr) => {
    tr.steps.forEach((step) => {
      if (!(step instanceof ReplaceStep || step instanceof ReplaceAroundStep)) return
      step.slice.content.descendants((node) => {
        if (ATTACHMENT_NODE_TYPES.has(node.type.name)) insertedSrcs.add(node.attrs.src)
        return true
      })
    })
  })
  return insertedSrcs
}

export default getInsertedAttachmentSrcs
