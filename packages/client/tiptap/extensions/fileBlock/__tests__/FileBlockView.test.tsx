import '../../__tests__/installHappyDom'
import {Provider as TooltipProvider} from '@radix-ui/react-tooltip'
import type {NodeViewProps} from '@tiptap/react'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {FileBlockAttrs} from '../../../../shared/tiptap/extensions/FileBlockBase'
import {happyWindow} from '../../__tests__/installHappyDom'
import {
  forgetUploadProgress,
  handOffUploadFrame,
  releaseLocalPoster,
  setUploadFrame,
  startUploadProgress,
  updateUploadProgress
} from '../../fileUpload/uploadProgressStore'
import {FileBlockUploadProgress} from '../FileBlockUploadProgress'
import {FileBlockView} from '../FileBlockView'

jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({authObj: {sub: 'viewer'}})
}))

const FILE_SRC = 'https://parabol.test/assets/Support/abc/assets/report.pdf'
const VIDEO_ATTRS = {
  src: 'https://parabol.test/assets/Support/abc/assets/demo.mp4',
  name: 'demo.mp4',
  size: 4096,
  fileType: 'video/mp4'
}

let root: Root
let container: HTMLElement
let fetchSpy: jest.Mock
let updateAttributes: jest.Mock
let editorCommands: unknown[][]

const BLOCK_POS = 7

const makeChain = () => {
  const chain = {
    setNodeSelection: (...args: unknown[]) => record('setNodeSelection', args),
    updateAttributes: (...args: unknown[]) => record('updateAttributes', args),
    focus: (...args: unknown[]) => record('focus', args),
    run: () => {
      editorCommands.push(['run'])
      return true
    }
  }
  const record = (command: string, args: unknown[]) => {
    editorCommands.push([command, ...args])
    return chain
  }
  return chain
}

const SUPPORT_SCOPE = {scopeKey: 'abc', assetScope: 'Support'}
const PAGE_SCOPE = {scopeKey: 'page:1', assetScope: 'Page'}

const renderFile = async (
  attrs: FileBlockAttrs,
  compact = false,
  isEditable = false,
  fileUpload = SUPPORT_SCOPE
) => {
  const editor = {
    isEditable,
    on: () => {},
    off: () => {},
    chain: makeChain,
    extensionStorage: {fileUpload},
    storage: {imageBlock: {compact}}
  }
  const props = {
    editor,
    getPos: () => BLOCK_POS,
    node: {attrs},
    selected: false,
    updateAttributes
  } as unknown as NodeViewProps
  await act(async () =>
    root.render(
      <TooltipProvider>
        <FileBlockView {...props} />
      </TooltipProvider>
    )
  )
}

const render = (compact: boolean, name = 'report.pdf') =>
  renderFile({src: FILE_SRC, name, size: 2048, fileType: 'application/pdf'}, compact)

const getClickTarget = () => container.querySelector<HTMLElement>('[contenteditable="false"]')!

const clickTarget = async () => {
  await act(async () => {
    getClickTarget().click()
  })
}

beforeEach(() => {
  jest
    .spyOn(happyWindow.HTMLMediaElement.prototype, 'canPlayType')
    .mockImplementation((type: string) => (type === 'video/mp4' ? 'maybe' : ''))
  fetchSpy = jest.fn(() => new Promise(() => {}))
  Object.assign(globalThis, {fetch: fetchSpy})
  updateAttributes = jest.fn()
  editorCommands = []
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  jest.restoreAllMocks()
})

test('with compact images, the part of a file row that downloads on click is only as wide as the row', async () => {
  await render(true)
  const target = getClickTarget()
  expect(target.textContent).toContain('report.pdf')
  expect(target.classList.contains('w-fit')).toBe(true)
  expect(target.classList.contains('max-w-full')).toBe(true)
  expect(target.classList.contains('mb-1')).toBe(true)
  await clickTarget()
  expect(fetchSpy).toHaveBeenCalledWith(FILE_SRC)
})

test('in a full-size editor, a file row still spans the editor', async () => {
  await render(false)
  expect(getClickTarget().classList.contains('w-fit')).toBe(false)
  expect(getClickTarget().classList.contains('mb-1')).toBe(false)
  await clickTarget()
  expect(fetchSpy).toHaveBeenCalledWith(FILE_SRC)
})

test('a compact file row has a hairline edge, so it stands apart from a light page', async () => {
  await render(true)
  const compactRow = getClickTarget().firstElementChild!
  expect(compactRow.classList.contains('border')).toBe(true)
  expect(compactRow.classList.contains('border-hairline')).toBe(true)
})

test('a full-size file row keeps no edge', async () => {
  await render(false)
  expect(getClickTarget().firstElementChild!.classList.contains('border')).toBe(false)
})

test('with compact images, a long file name is cut short with an ellipsis and kept whole on hover', async () => {
  const longName = `${'customer-session-export-'.repeat(8)}final.har`
  await render(true, longName)
  const nameLabel = Array.from(getClickTarget().querySelectorAll('span')).find(
    ({textContent}) => textContent === longName
  )!
  expect(nameLabel.classList.contains('truncate')).toBe(true)
  expect(nameLabel.title).toBe(longName)
  expect(nameLabel.parentElement!.classList.contains('min-w-0')).toBe(true)
  const sizeLabel = nameLabel.nextElementSibling!
  expect(sizeLabel.classList.contains('shrink-0')).toBe(true)
})

test('in a full-size editor, a file name is laid out as before', async () => {
  await render(false)
  const nameLabel = Array.from(getClickTarget().querySelectorAll('span')).find(
    ({textContent}) => textContent === 'report.pdf'
  )!
  expect(nameLabel.className).toBe('mr-2')
  expect(nameLabel.hasAttribute('title')).toBe(false)
})

const selectedRowClass = 'group-[.ProseMirror-selectednode]:bg-surface-hover'

test('a read-only compact file row never looks selected, since a message opens with its first row selected', async () => {
  await render(true)
  expect(getClickTarget().firstElementChild!.classList.contains(selectedRowClass)).toBe(false)
})

test('a file row in a full-size editor still shows when it is selected', async () => {
  await render(false)
  expect(getClickTarget().firstElementChild!.classList.contains(selectedRowClass)).toBe(true)
})

const getVideo = () => container.querySelector('video')

test('a video the browser can play shows a player, its name and a download button', async () => {
  await renderFile(VIDEO_ATTRS)
  const video = getVideo()!
  expect(video.getAttribute('src')).toBe(VIDEO_ATTRS.src)
  expect(video.hasAttribute('controls')).toBe(true)
  expect(video.getAttribute('preload')).toBe('metadata')
  expect(video.hasAttribute('playsinline')).toBe(true)
  expect(container.textContent).toContain('demo.mp4')
  await act(async () => {
    container.querySelector<HTMLElement>('button[aria-label="Download"]')!.click()
  })
  expect(fetchSpy).toHaveBeenCalledWith(VIDEO_ATTRS.src)
})

test('a click on the player does not download the video', async () => {
  await renderFile(VIDEO_ATTRS)
  await act(async () => {
    getVideo()!.click()
  })
  expect(fetchSpy).not.toHaveBeenCalled()
})

test('a video type the browser cannot play keeps the file card', async () => {
  await renderFile({...VIDEO_ATTRS, name: 'demo.avi', fileType: 'video/x-msvideo'})
  expect(getVideo()).toBeNull()
  expect(getClickTarget().textContent).toContain('demo.avi')
})

test('a video that fails to load turns back into the file card', async () => {
  await renderFile(VIDEO_ATTRS)
  await act(async () => {
    getVideo()!.dispatchEvent(new Event('error'))
  })
  expect(getVideo()).toBeNull()
  await clickTarget()
  expect(fetchSpy).toHaveBeenCalledWith(VIDEO_ATTRS.src)
})

test('a video that failed to load gets a player again once its file moves', async () => {
  await renderFile(VIDEO_ATTRS)
  await act(async () => {
    getVideo()!.dispatchEvent(new Event('error'))
  })
  const movedSrc = 'https://parabol.test/assets/Support/abc/assets/demo-2.mp4'
  await renderFile({...VIDEO_ATTRS, src: movedSrc})
  expect(getVideo()!.getAttribute('src')).toBe(movedSrc)
})

const getProgressBar = () => container.querySelector('[role="progressbar"]')
const getCancelButton = () =>
  container.querySelector<HTMLElement>('button[aria-label="Cancel upload"]')

test('on a page, a video still uploading in another tab shows an uploading card with no cancel, then the player when it lands', async () => {
  await renderFile(
    {...VIDEO_ATTRS, src: 'blob:https://parabol.test/another-tab'},
    false,
    false,
    PAGE_SCOPE
  )
  expect(getVideo()).toBeNull()
  expect(getProgressBar()!.getAttribute('aria-valuetext')).toBe('Uploading…')
  const indeterminateFill = getProgressBar()!.firstElementChild!
  expect(indeterminateFill.classList.contains('w-1/3')).toBe(true)
  expect(indeterminateFill.classList.contains('motion-reduce:w-full')).toBe(false)
  expect(getProgressBar()!.hasAttribute('aria-valuenow')).toBe(false)
  expect(getClickTarget().textContent).toContain('Uploading…')
  expect(getCancelButton()).toBeNull()
  await renderFile(VIDEO_ATTRS)
  expect(getVideo()!.getAttribute('src')).toBe(VIDEO_ATTRS.src)
  expect(getProgressBar()).toBeNull()
})

test('on a page, a video still uploading in another tab keeps the shape it will play in', async () => {
  await renderFile(
    {...VIDEO_ATTRS, src: 'blob:https://parabol.test/another-tab', aspectRatio: 0.5625},
    false,
    false,
    PAGE_SCOPE
  )
  expect(container.querySelector('img')).toBeNull()
  const mediaArea = getProgressBar()!.closest('[contenteditable="false"]')!
    .firstElementChild as HTMLElement
  expect(mediaArea.style.aspectRatio).toMatch(/^auto 0\.5625\b/)
  expect(mediaArea.classList.contains('bg-surface-well')).toBe(true)
})

test('a file attached to a comment while it uploads keeps the shimmer and shows no progress', async () => {
  await renderFile({...VIDEO_ATTRS, src: 'blob:https://parabol.test/another-tab'}, true)
  expect(getClickTarget().hasAttribute('data-uploading')).toBe(true)
  expect(getProgressBar()).toBeNull()
})

test('outside a page, a full-size file still uploading keeps the shimmer and shows no progress', async () => {
  await renderFile({...VIDEO_ATTRS, src: 'blob:https://parabol.test/another-tab'})
  expect(getClickTarget().hasAttribute('data-uploading')).toBe(true)
  expect(getProgressBar()).toBeNull()
})

const LOCAL_SRC = 'blob:https://parabol.test/this-tab'
const PDF_UPLOAD = {
  src: LOCAL_SRC,
  name: 'report.pdf',
  size: 101_700_000,
  fileType: 'application/pdf'
}

test('the uploader sees the upload start, then its progress, and can cancel it without downloading it', async () => {
  const cancel = jest.fn()
  startUploadProgress(LOCAL_SRC, {phase: 'starting', total: PDF_UPLOAD.size, cancel})
  await renderFile(PDF_UPLOAD, false, true, PAGE_SCOPE)
  expect(getClickTarget().textContent).toContain('Starting upload…')
  expect(getProgressBar()!.getAttribute('aria-valuetext')).toBe('Starting upload…')
  await act(async () => {
    updateUploadProgress(LOCAL_SRC, {phase: 'sending', loaded: 42_700_000, total: PDF_UPLOAD.size})
  })
  const progressBar = getProgressBar()!
  expect(progressBar.getAttribute('aria-valuenow')).toBe('41')
  expect(progressBar.getAttribute('aria-valuetext')).toBe('41%')
  expect(progressBar.getAttribute('aria-label')).toBe('Uploading report.pdf')
  expect(getClickTarget().textContent).toMatch(/41% · 42\.7\sMB of 101\.7\sMB/)
  await act(async () => {
    getCancelButton()!.click()
  })
  expect(cancel).toHaveBeenCalledTimes(1)
  expect(fetchSpy).not.toHaveBeenCalled()
  await act(async () => forgetUploadProgress(LOCAL_SRC))
})

test('once the store has the file the upload is finishing, and its cancel button stays put but does nothing', async () => {
  const cancel = jest.fn()
  startUploadProgress(LOCAL_SRC, {phase: 'starting', total: PDF_UPLOAD.size, cancel})
  updateUploadProgress(LOCAL_SRC, {phase: 'finishing'})
  await renderFile(PDF_UPLOAD, false, true, PAGE_SCOPE)
  expect(getClickTarget().textContent).toContain('Finishing up…')
  expect(getProgressBar()!.getAttribute('aria-valuenow')).toBe('100')
  expect(getProgressBar()!.getAttribute('aria-valuetext')).toBe('Finishing up…')
  const cancelButton = getCancelButton()!
  expect(cancelButton.getAttribute('aria-disabled')).toBe('true')
  await act(async () => {
    cancelButton.click()
  })
  expect(cancel).not.toHaveBeenCalled()
  expect(fetchSpy).not.toHaveBeenCalled()
  await act(async () => forgetUploadProgress(LOCAL_SRC))
})

test('time left is read out with the percent sent', async () => {
  const progress = {
    phase: 'sending' as const,
    loaded: 42_700_000,
    total: 101_700_000,
    secondsLeft: 38,
    frameSrc: null,
    cancel: () => {}
  }
  await act(async () =>
    root.render(<FileBlockUploadProgress name='report.pdf' progress={progress} />)
  )
  expect(getProgressBar()!.getAttribute('aria-valuetext')).toBe('41%, about 40 seconds left')
  expect(container.textContent).toContain('About 40 seconds left')
  expect(container.querySelector('p')).toBeNull()
})

test('an upload with no byte count shows it is uploading and can still be canceled', async () => {
  startUploadProgress(LOCAL_SRC, {phase: 'uploading', total: PDF_UPLOAD.size, cancel: jest.fn()})
  await renderFile(PDF_UPLOAD, false, true, PAGE_SCOPE)
  expect(getProgressBar()!.hasAttribute('aria-valuenow')).toBe(false)
  expect(getClickTarget().textContent).toContain('Uploading…')
  expect(getCancelButton()).not.toBeNull()
  await act(async () => forgetUploadProgress(LOCAL_SRC))
})

test('the uploader sees the video’s first frame in the box the player will take', async () => {
  jest.spyOn(URL, 'createObjectURL').mockReturnValue('blob:https://parabol.test/frame')
  const revokeObjectURL = jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  startUploadProgress(LOCAL_SRC, {phase: 'starting', total: 4096, cancel: jest.fn()})
  setUploadFrame(LOCAL_SRC, new File(['jpeg'], 'demo-poster.jpg', {type: 'image/jpeg'}))
  await renderFile({...VIDEO_ATTRS, src: LOCAL_SRC, aspectRatio: 1.7778}, false, true, PAGE_SCOPE)
  const frame = container.querySelector('img')!
  expect(frame.getAttribute('src')).toBe('blob:https://parabol.test/frame')
  expect(frame.style.aspectRatio).toMatch(/^auto 1\.7778\b/)
  expect(getCancelButton()).not.toBeNull()
  await act(async () => forgetUploadProgress(LOCAL_SRC))
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:https://parabol.test/frame')
})

test('a video that just finished uploading shows its local frame until its hosted poster arrives', async () => {
  jest.spyOn(URL, 'createObjectURL').mockReturnValue('blob:https://parabol.test/frame')
  jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  const hostedVideo = {...VIDEO_ATTRS, src: '/assets/Page/1/assets/demo.mp4'}
  startUploadProgress(LOCAL_SRC, {phase: 'starting', total: 4096, cancel: jest.fn()})
  setUploadFrame(LOCAL_SRC, new File(['jpeg'], 'demo-poster.jpg', {type: 'image/jpeg'}))
  handOffUploadFrame(LOCAL_SRC, hostedVideo.src)
  forgetUploadProgress(LOCAL_SRC)
  await renderFile(hostedVideo, false, true, PAGE_SCOPE)
  expect(getVideo()!.getAttribute('poster')).toBe('blob:https://parabol.test/frame')
  await act(async () => releaseLocalPoster(hostedVideo.src))
  await renderFile({...hostedVideo, poster: POSTER_SRC}, false, true, PAGE_SCOPE)
  expect(getVideo()!.getAttribute('poster')).toBe(POSTER_SRC)
})

test('the player and its menu are named for screen readers', async () => {
  await renderFile(VIDEO_ATTRS, false, true)
  expect(getVideo()!.getAttribute('aria-label')).toBe('demo.mp4')
  expect(container.querySelector('button[aria-label="More options"]')).not.toBeNull()
})

test('a video attached to a comment or support message stays a file row', async () => {
  await renderFile(VIDEO_ATTRS, true)
  expect(getVideo()).toBeNull()
})

test('a video on another site is never loaded into a player', async () => {
  await renderFile({...VIDEO_ATTRS, src: 'https://elsewhere.test/demo.mp4'})
  expect(getVideo()).toBeNull()
})

const pressKey = async (target: Element, key: string) => {
  await act(async () => {
    target.dispatchEvent(new KeyboardEvent('keydown', {key, bubbles: true}))
    await new Promise((resolve) => setTimeout(resolve))
  })
}

test('a rename typed while a video uploads survives the switch to the player', async () => {
  const uploadingVideo = {...VIDEO_ATTRS, src: 'blob:https://parabol.test/another-tab'}
  await renderFile(uploadingVideo, false, true)
  await pressKey(container.querySelector('button[aria-label="More options"]')!, 'Enter')
  await act(async () => {
    document.querySelector<HTMLElement>('[role="menuitem"]')!.click()
  })
  const typedName = 'Sprint demo'
  await act(async () => {
    const input = container.querySelector('input')!
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(
      input,
      typedName
    )
    input.dispatchEvent(new Event('input', {bubbles: true}))
  })
  await renderFile(VIDEO_ATTRS, false, true)
  expect(getVideo()).not.toBeNull()
  const input = container.querySelector('input')!
  expect(input.value).toBe(typedName)
  expect(document.activeElement).toBe(input)
  expect(updateAttributes).not.toHaveBeenCalled()
  await pressKey(input, 'Enter')
  expect(updateAttributes).toHaveBeenCalledWith({name: typedName})
})

const POSTER_SRC = '/assets/Page/1/assets/demo-poster.jpg'

test('a video with a poster and a stored shape shows the poster in a box of that shape', async () => {
  await renderFile(
    {...VIDEO_ATTRS, poster: POSTER_SRC, aspectRatio: 0.5625},
    false,
    false,
    PAGE_SCOPE
  )
  const video = getVideo()!
  expect(video.getAttribute('poster')).toBe(POSTER_SRC)
  expect(video.style.aspectRatio).toMatch(/^auto 0\.5625\b/)
})

test('a video from before posters keeps the 16:9 box until it loads', async () => {
  await renderFile(VIDEO_ATTRS)
  const video = getVideo()!
  expect(video.hasAttribute('poster')).toBe(false)
  expect(video.style.aspectRatio).toBe('')
  expect(video.classList.contains('aspect-[auto_16/9]')).toBe(true)
})

test('a poster on another site is never loaded', async () => {
  await renderFile(
    {...VIDEO_ATTRS, poster: 'https://elsewhere.test/pixel.png'},
    false,
    false,
    PAGE_SCOPE
  )
  expect(getVideo()!.hasAttribute('poster')).toBe(false)
})

test('a poster not yet copied from another page is not loaded', async () => {
  const otherPagePoster = '/assets/Page/2/assets/demo-poster.jpg'
  await renderFile({...VIDEO_ATTRS, poster: otherPagePoster}, false, false, PAGE_SCOPE)
  expect(getVideo()!.hasAttribute('poster')).toBe(false)
})

const openMenu = async () => {
  await pressKey(container.querySelector('button[aria-label="More options"]')!, 'Enter')
}

const getMenuItem = (label: string) =>
  Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(
    ({textContent}) => textContent === label
  )

const toggledTo = (displayMode: 'card' | null) => [
  ['setNodeSelection', BLOCK_POS],
  ['updateAttributes', 'fileBlock', {displayMode}],
  ['focus', null, {scrollIntoView: false}],
  ['run']
]

test('the menu turns a video into a file card by selecting the block, setting displayMode and refocusing the editor', async () => {
  await renderFile(VIDEO_ATTRS, false, true)
  await openMenu()
  await act(async () => {
    getMenuItem('Show as file')!.click()
  })
  expect(editorCommands).toEqual(toggledTo('card'))
})

test('a video shown as a file is a card whose menu turns it back into a player', async () => {
  await renderFile({...VIDEO_ATTRS, displayMode: 'card'}, false, true)
  expect(getVideo()).toBeNull()
  expect(getClickTarget().textContent).toContain('demo.mp4')
  await openMenu()
  expect(getMenuItem('Show as file')).toBeUndefined()
  await act(async () => {
    getMenuItem('Show as video')!.click()
  })
  expect(editorCommands).toEqual(toggledTo(null))
})

test('a file that is not a playable video has no player choice in its menu', async () => {
  await renderFile(
    {src: FILE_SRC, name: 'report.pdf', size: 2048, fileType: 'application/pdf'},
    false,
    true
  )
  await openMenu()
  expect(getMenuItem('Rename')).toBeDefined()
  expect(getMenuItem('Show as file')).toBeUndefined()
  expect(getMenuItem('Show as video')).toBeUndefined()
})

test('a video still uploading has no player choice in its menu', async () => {
  await renderFile({...VIDEO_ATTRS, src: 'blob:https://parabol.test/another-tab'}, false, true)
  await openMenu()
  expect(getMenuItem('Rename')).toBeDefined()
  expect(getMenuItem('Show as file')).toBeUndefined()
})
