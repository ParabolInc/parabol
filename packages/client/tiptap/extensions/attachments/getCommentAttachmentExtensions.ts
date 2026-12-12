import {Extension, type Extensions} from '@tiptap/core'
import {FileHandler} from '@tiptap/extension-file-handler'
import type {Node} from '@tiptap/pm/model'
import {NodeSelection, Plugin, Selection, TextSelection, type Transaction} from '@tiptap/pm/state'
import {ReplaceAroundStep, ReplaceStep} from '@tiptap/pm/transform'
import type {TierEnum} from '../../../__generated__/useTipTapPageEditor_viewer.graphql'
import type {AssetScopeEnum} from '../../../__generated__/useUploadUserAssetMutation.graphql'
import type Atmosphere from '../../../Atmosphere'
import FileBlock from '../fileBlock/FileBlock'
import {FileUpload} from '../fileUpload/FileUpload'
import {fileUploadSettledMeta} from '../fileUpload/onUploadTipTapFile'
import {forgetUploadBySrc} from '../fileUpload/uploadRegistry'
import ImageBlock from '../imageBlock/ImageBlock'
import uploadCommentAttachmentFiles from './uploadCommentAttachmentFiles'

export interface CommentAttachmentsConfig {
  assetScope: AssetScopeEnum
  scopeKey: string
  highestTier: TierEnum
  acceptsFiles: boolean
}

const ATTACHMENT_NODE_TYPES = new Set(['imageBlock', 'fileBlock'])

const getAttachmentSrcs = (doc: Node) => {
  const srcs = new Set<string>()
  doc.descendants((node) => {
    if (!ATTACHMENT_NODE_TYPES.has(node.type.name)) return true
    if (typeof node.attrs.src === 'string') srcs.add(node.attrs.src)
    return false
  })
  return srcs
}

const ForgetRemovedUploads = Extension.create({
  name: 'forgetRemovedUploads',
  onTransaction({transaction}) {
    if (!transaction.docChanged || transaction.getMeta(fileUploadSettledMeta)) return
    const keptSrcs = getAttachmentSrcs(transaction.doc)
    getAttachmentSrcs(transaction.before).forEach((src) => {
      if (!keptSrcs.has(src)) forgetUploadBySrc(src)
    })
  }
})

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

const CaretAfterNewAttachment = Extension.create({
  name: 'caretAfterNewAttachment',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        appendTransaction(transactions, _oldState, newState) {
          const {selection} = newState
          if (
            !(selection instanceof NodeSelection) ||
            !ATTACHMENT_NODE_TYPES.has(selection.node.type.name) ||
            !getInsertedAttachmentSrcs(transactions).has(selection.node.attrs.src)
          ) {
            return null
          }
          const tr = newState.tr
          const textAfter = Selection.findFrom(tr.doc.resolve(selection.to), 1, true)
          if (textAfter) return tr.setSelection(textAfter)
          tr.insert(selection.to, newState.schema.nodes.paragraph!.create())
          return tr.setSelection(TextSelection.create(tr.doc, selection.to + 1))
        }
      })
    ]
  }
})

const makeAttachmentKeyboardShortcuts = (onSubmit?: () => void) =>
  Extension.create({
    name: 'attachmentKeyboardShortcuts',
    priority: 101,
    addKeyboardShortcuts() {
      return {
        Enter: ({editor}) => {
          const {selection} = editor.state
          if (
            !(selection instanceof NodeSelection) ||
            !ATTACHMENT_NODE_TYPES.has(selection.node.type.name)
          ) {
            return false
          }
          const nodeBelow = editor.state.doc.resolve(selection.to).nodeAfter
          if (nodeBelow?.type.name === 'paragraph' && nodeBelow.content.size === 0) {
            return editor.commands.setTextSelection(selection.to + 1)
          }
          return editor.commands.insertContentAt(selection.to, {type: 'paragraph'})
        },
        'Mod-Enter': () => {
          if (!onSubmit) return false
          onSubmit()
          return true
        }
      }
    }
  })

export const getCommentAttachmentExtensions = (
  config: CommentAttachmentsConfig,
  {
    atmosphere,
    isEditable,
    onSubmit
  }: {atmosphere: Atmosphere; isEditable: boolean; onSubmit?: () => void}
): Extensions => {
  const {assetScope, scopeKey, highestTier, acceptsFiles} = config
  return [
    ImageBlock.configure({compact: true, expandButton: false}),
    FileBlock,
    FileUpload.configure({atmosphere, assetScope, scopeKey, highestTier}),
    ...(isEditable
      ? [
          makeAttachmentKeyboardShortcuts(onSubmit),
          ForgetRemovedUploads,
          CaretAfterNewAttachment,
          FileHandler.configure({
            onDrop: (editor, files, pos) => {
              uploadCommentAttachmentFiles(editor, files, acceptsFiles, pos)
            },
            onPaste: (editor, files, htmlContent) => {
              uploadCommentAttachmentFiles(editor, files, acceptsFiles && !htmlContent)
            }
          })
        ]
      : [])
  ]
}
