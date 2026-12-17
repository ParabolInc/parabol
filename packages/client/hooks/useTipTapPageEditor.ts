import type {HocuspocusProvider} from '@hocuspocus/provider'
import {SearchAndReplace} from '@sereneinserenade/tiptap-search-and-replace'
import {useLocation, useNavigate} from '@tanstack/react-router'
import Collaboration from '@tiptap/extension-collaboration'
import {CollaborationCaret} from '@tiptap/extension-collaboration-caret'
import {Details, DetailsContent, DetailsSummary} from '@tiptap/extension-details'
import {Document} from '@tiptap/extension-document'
import {FileHandler} from '@tiptap/extension-file-handler'
import Highlight from '@tiptap/extension-highlight'
import {TaskItem, TaskList} from '@tiptap/extension-list'
import Mention from '@tiptap/extension-mention'
import {TableRow} from '@tiptap/extension-table'
import {Focus, Placeholder} from '@tiptap/extensions'
import {Markdown} from '@tiptap/markdown'
import {type Editor, useEditor} from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import graphql from 'babel-plugin-relay/macro'
import {useEffect, useRef} from 'react'
import {readInlineData} from 'relay-runtime'
import AutoJoiner from 'tiptap-extension-auto-joiner'
import type {
  TierEnum,
  useTipTapPageEditor_viewer$key
} from '../__generated__/useTipTapPageEditor_viewer.graphql'
import {LoomExtension} from '../components/TipTapEditor/LoomExtension'
import {TiptapLinkExtension} from '../components/TipTapEditor/TiptapLinkExtension'
import {useArchivePageMutation} from '../mutations/useArchivePageMutation'
import useCreateUserAssetUploadMutation from '../mutations/useCreateUserAssetUploadMutation'
import {
  type DuplicateExecute,
  useDuplicatePageMutation
} from '../mutations/useDuplicatePageMutation'
import useFinishUserAssetUploadMutation from '../mutations/useFinishUserAssetUploadMutation'
import {useUploadUserAsset} from '../mutations/useUploadUserAsset'
import {themeBackgroundColors} from '../shared/themeBackgroundColors'
import {CalloutTitleBase} from '../shared/tiptap/extensions/CalloutTitleBase'
import {SafeTextStyleKit} from '../shared/tiptap/extensions/SafeTextStyleKit'
import {moveDroppedBlocks} from '../tiptap/blockMove/moveDroppedBlocks'
import {BlockArrival} from '../tiptap/extensions/BlockArrival'
import {BlockMoveHistory} from '../tiptap/extensions/BlockMoveHistory'
import {BlockMoveKeys} from '../tiptap/extensions/BlockMoveKeys'
import {BlockSelection} from '../tiptap/extensions/BlockSelection'
import {Callout} from '../tiptap/extensions/callout/Callout'
import {EmbedBlock} from '../tiptap/extensions/embedBlock/EmbedBlock'
import {handleServerEmbedMessage} from '../tiptap/extensions/fileBlock/embedManager'
import FileBlock from '../tiptap/extensions/fileBlock/FileBlock'
import {FileUpload} from '../tiptap/extensions/fileUpload/FileUpload'
import {IndentHandler} from '../tiptap/extensions/IndentHandler'
import ImageBlock from '../tiptap/extensions/imageBlock/ImageBlock'
import {InsightsBlock} from '../tiptap/extensions/insightsBlock/InsightsBlock'
import {ResponseBlock} from '../tiptap/extensions/insightsBlock/ResponseBlock'
import {TaskBlock} from '../tiptap/extensions/insightsBlock/TaskBlock'
import {ThinkingBlock} from '../tiptap/extensions/insightsBlock/ThinkingBlock'
import {PageDragHandle} from '../tiptap/extensions/PageDragHandle'
import {PageLinkBlock} from '../tiptap/extensions/pageLinkBlock/PageLinkBlock'
import {
  SyncedBlockEdges,
  type SyncedBlockEdgesOptions
} from '../tiptap/extensions/pageLinkBlock/SyncedBlockEdges'
import {showSyncedBlockRemovalSnack} from '../tiptap/extensions/pageLinkBlock/showSyncedBlockRemovalSnack'
import {SyncedBlockDrops} from '../tiptap/extensions/pageLinkBlock/syncedBlockDrops'
import type {SyncedBlockRemoval} from '../tiptap/extensions/pageLinkBlock/syncedBlockRemovalPlugin'
import {PageLinkPicker} from '../tiptap/extensions/pageLinkPicker/PageLinkPicker'
import {PageUserMention} from '../tiptap/extensions/pageUserMention/PageUserMention'
import {pageUserSuggestion} from '../tiptap/extensions/pageUserMention/pageUserSuggestion'
import {getPageSlashCommands} from '../tiptap/extensions/slashCommand/getPageSlashCommands'
import {SlashCommand} from '../tiptap/extensions/slashCommand/SlashCommand'
import {Table} from '../tiptap/extensions/table/Table'
import {TableCell} from '../tiptap/extensions/table/TableCell'
import {TableHeader} from '../tiptap/extensions/table/TableHeader'
import {TableOfContents} from '../tiptap/extensions/tableOfContents/TableOfContents'
import {getPageFileType} from '../tiptap/getPageFileType'
import {pagePlaceholderText, syncedBlockPlaceholderText} from '../tiptap/pagePlaceholderText'
import {MAX_FILE_SIZE_FREE} from '../utils/constants'
import {tiptapEmojiConfig} from '../utils/tiptapEmojiConfig'
import {isArrivalPending} from './useArrivalHighlight'
import useAtmosphere from './useAtmosphere'
import useEventCallback from './useEventCallback'
import {usePageLinkPlaceholder} from './usePageLinkPlaceholder'
import {lookupPageViewerAccess} from './usePageViewerAccess'

const colorIdx = Math.floor(Math.random() * themeBackgroundColors.length)
export const useTipTapPageEditor = (
  provider: HocuspocusProvider,
  options: {
    pageId: string
    viewerRef: useTipTapPageEditor_viewer$key | null
    teamId?: string
    nested?: SyncedBlockEdgesOptions & {
      preferredName?: string
      highestTier?: TierEnum
    }
  }
) => {
  const {pageId, viewerRef, nested} = options
  const user = readInlineData(
    graphql`
      fragment useTipTapPageEditor_viewer on User @inline {
        preferredName
        highestTier
        organizations {
          hasDatabases: featureFlag(featureName: "Databases")
        }
      }
    `,
    viewerRef
  )
  const [commit] = useUploadUserAsset()
  const [createUpload] = useCreateUserAssetUploadMutation()
  const [finishUpload] = useFinishUserAssetUploadMutation()
  const preferredName = nested ? nested.preferredName : user?.preferredName
  const hasDatabases = !!user?.organizations?.find((org) => org?.hasDatabases)
  const atmosphere = useAtmosphere()
  const navigate = useNavigate()
  const hash = useLocation({select: (location) => (location.hash ? `#${location.hash}` : '')})
  const [executeArchive] = useArchivePageMutation()
  const [executeDuplicate] = useDuplicatePageMutation()
  const duplicatePage: DuplicateExecute = useEventCallback((config) => executeDuplicate(config))
  const onSyncedBlockRemoved = useEventCallback(
    (removal: SyncedBlockRemoval, removedFrom: Editor) => {
      showSyncedBlockRemovalSnack({
        atmosphere,
        editor: removedFrom,
        navigate,
        executeArchive,
        removal
      })
    }
  )
  const placeholderRef = useRef<string | undefined>(undefined)
  const editor = useEditor(
    {
      content: '',
      extensions: [
        Document.extend({
          content: 'heading block*'
        }),
        StarterKit.configure({
          document: false,
          undoRedo: false,
          link: false,
          dropcursor: {color: 'var(--color-accent)', width: 3},
          trailingNode: nested ? false : {node: 'paragraph'}
        }),
        SafeTextStyleKit,
        Highlight,
        Details.configure({
          persist: true,
          HTMLAttributes: {
            class: 'details'
          }
        }),
        DetailsSummary,
        DetailsContent,
        Callout,
        CalloutTitleBase,
        Table.configure({
          allowTableNodeSelection: true
        }),
        TableRow,
        TableHeader,
        TableCell,
        TaskList,
        TaskItem.configure({
          nested: true
        }),
        SlashCommand.configure({
          commands: getPageSlashCommands({hasDatabases, nested: !!nested})
        }),
        ...(nested ? [SyncedBlockEdges.configure(nested)] : []),
        Focus,
        FileUpload.configure({
          scopeKey: pageId,
          assetScope: 'Page',
          atmosphere,
          commit,
          directUpload: {createUpload, finishUpload},
          highestTier: nested ? nested.highestTier : user?.highestTier
        }),
        EmbedBlock,
        ImageBlock.configure({
          editorWidth: 720,
          editorHeight: 400
        }),
        IndentHandler,
        LoomExtension,
        PageDragHandle.configure({
          pageId,
          atmosphere,
          isNested: !!nested,
          duplicatePage,
          navigate
        }),
        SyncedBlockDrops.configure({pageId, isNested: !!nested, onBlockDrop: moveDroppedBlocks}),
        BlockSelection,
        BlockMoveKeys.configure({atmosphere, pageId}),
        Placeholder.configure({
          showOnlyWhenEditable: false,
          includeChildren: true,
          emptyNodeClass: 'is-empty print:hidden',
          placeholder: (props) =>
            placeholderRef.current ||
            (nested ? syncedBlockPlaceholderText(props) : pagePlaceholderText(props))
        }),
        PageUserMention.configure({
          atmosphere,
          suggestion: pageUserSuggestion
        }),
        Mention.extend({name: 'emojiMention'}).configure(tiptapEmojiConfig),
        TiptapLinkExtension.configure({
          openOnClick: false
        }),
        SearchAndReplace,
        Collaboration.configure({
          document: provider?.document
        }),
        CollaborationCaret.configure({
          render(user) {
            const cursor = document.createElement('span')
            let downAt: number | undefined = undefined
            cursor.addEventListener('pointerdown', () => {
              // sometimes the cursor can get in the way
              // If the user gets frustrated enough to click it, hide it for 5 seconds
              // if they tap & hold it out of rage, remove it indefinitely
              // it'll re-appear when the remote user moves it
              downAt = Date.now()
            })
            cursor.addEventListener('pointerup', () => {
              cursor.classList.add('hidden')
              const pressDuration = downAt ? Date.now() - downAt : 0
              if (pressDuration > 300) return
              setTimeout(() => {
                if (cursor.isConnected) {
                  cursor.classList.remove('hidden')
                }
              }, 5000)
            })
            cursor.classList.add(
              'collaboration-carets__caret',
              '-mx-px',
              'relative',
              'break-normal',
              'border-x-slate-900',
              'border',
              'transition-opacity',
              'hover:cursor-text',
              'hover:opacity-20',
              'print:hidden'
            )
            // awareness comes from other clients, so only a hex color may reach the style attribute
            const color = /^#[0-9a-f]{6}$/i.test(user.color) ? user.color : '#808080'
            cursor.setAttribute('style', `border-color: ${color}`)

            const label = document.createElement('div')
            label.classList.add(
              'collaboration-carets__label',
              '-left-px',
              '-top-5',
              'absolute',
              'select-none',
              'whitespace-nowrap',
              'rounded-t-sm',
              'rounded-br-sm',
              'px-1',
              'py-0.5',
              'font-semibold',
              'text-white',
              'text-xs'
            )
            label.setAttribute('style', `background-color: ${color}`)
            label.insertBefore(document.createTextNode(user.name), null)
            cursor.insertBefore(label, null)

            return cursor
          },
          provider,
          user: {
            name: preferredName,
            color: `#${themeBackgroundColors[colorIdx]}`
          }
        }),
        BlockMoveHistory.configure({atmosphere}),
        BlockArrival,
        InsightsBlock,
        AutoJoiner.configure({elementsToJoin: ['taskList']}),
        Markdown,
        PageLinkPicker.configure({
          atmosphere
        }),
        PageLinkBlock.configure({
          yDoc: provider.document,
          getViewerAccess: (pageCode) => lookupPageViewerAccess(atmosphere, pageCode),
          preferredName,
          highestTier: nested ? nested.highestTier : user?.highestTier,
          pageId,
          pastedLinksAreCopies: !!nested,
          onSyncedBlockRemoved
        }),
        TableOfContents,
        TaskBlock,
        ThinkingBlock,
        ResponseBlock,
        FileBlock,
        FileHandler.configure({
          onDrop: (currentEditor, files, pos) => {
            ;(async () => {
              for (let i = 0; i < files.length; i++) {
                const file = files[i]!
                const targetType = getPageFileType(file, !!nested)
                if (targetType === 'csv' || targetType === 'xlsx') {
                  if (file.size > MAX_FILE_SIZE_FREE) {
                    atmosphere.eventEmitter.emit('addSnackbar', {
                      key: 'fileTooBIG',
                      message: `The file is too large to import, embedding it.`,
                      autoDismiss: 5
                    })
                    await currentEditor.storage.fileUpload.onUpload(
                      file,
                      currentEditor,
                      'file',
                      pos
                    )
                    continue
                  }
                  currentEditor.emit('importDatabase', {file, targetType, pos})
                  continue
                }
                await currentEditor.storage.fileUpload.onUpload(
                  file,
                  currentEditor,
                  targetType,
                  pos
                )
              }
            })()
          },
          onPaste: (currentEditor, files, htmlContent) => {
            if (htmlContent) {
              // Process image files that were provided alongside HTML content.
              // These typically correspond to data: URI images that parseHTML excludes.
              ;(async () => {
                for (const file of files) {
                  if (getPageFileType(file, !!nested) !== 'image') continue
                  await currentEditor.storage.fileUpload.onUpload(file, currentEditor, 'image')
                }
              })()
              return
            }
            ;(async () => {
              for (let i = 0; i < files.length; i++) {
                const file = files[i]!
                const targetType = getPageFileType(file, !!nested)
                if (targetType === 'csv' || targetType === 'xlsx') {
                  if (file.size > MAX_FILE_SIZE_FREE) {
                    atmosphere.eventEmitter.emit('addSnackbar', {
                      key: 'fileTooBIG',
                      message: `The file is too large to import, embedding it.`,
                      autoDismiss: 5
                    })
                    currentEditor.storage.fileUpload.onUpload(file, currentEditor, 'file')
                    return
                  }
                  currentEditor.emit('importDatabase', {file, targetType, pos: undefined})
                  continue
                }
                await currentEditor.storage.fileUpload.onUpload(file, currentEditor, targetType)
              }
            })()
          }
        })
      ],
      autofocus: !nested && !isArrivalPending(pageId, hash),
      editable: true
    },
    [provider]
  )

  usePageLinkPlaceholder(editor!, placeholderRef)
  useEffect(() => {
    provider.on('stateless', handleServerEmbedMessage)
    return () => {
      provider.off('stateless', handleServerEmbedMessage)
    }
  }, [provider])

  return {editor}
}
