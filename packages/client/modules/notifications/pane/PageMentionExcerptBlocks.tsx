import {cn} from '../../../ui/cn'
import getPagePreviewBlocks from './getPagePreviewBlocks'

interface Props {
  markdown: string
}

const BLOCK_SEPARATOR = '\n\n'

const getTextBlock = (markdown: string) => {
  const [block] = getPagePreviewBlocks(markdown, 1, {hasTitle: false, mentionPrefix: '@'})
  return block?.kind === 'text' ? block : undefined
}

const splitExcerpt = (markdown: string) => {
  const separatorIdx = markdown.lastIndexOf(BLOCK_SEPARATOR)
  if (separatorIdx === -1) return {markdownBefore: '', markdownOfMention: markdown}
  return {
    markdownBefore: markdown.slice(0, separatorIdx),
    markdownOfMention: markdown.slice(separatorIdx + BLOCK_SEPARATOR.length)
  }
}

const PageMentionExcerptBlocks = ({markdown}: Props) => {
  const {markdownBefore, markdownOfMention} = splitExcerpt(markdown)
  const blockBefore = getTextBlock(markdownBefore)
  const mentionBlock = getTextBlock(markdownOfMention)
  if (!blockBefore && !mentionBlock) return null
  return (
    <div className='flex flex-col'>
      {blockBefore && (
        <p
          className={cn(
            'wrap-break-word m-0 mb-2 text-sm leading-[22px]',
            blockBefore.isHeading ? 'font-semibold text-fg-primary' : 'text-fg-secondary'
          )}
        >
          {blockBefore.text}
        </p>
      )}
      {mentionBlock && (
        <p
          className={cn(
            'm-0',
            'wrap-break-word -mx-2 rounded-md bg-callout-info-fill px-2 py-1.5 text-fg-primary text-sm leading-[22px] shadow-[inset_3px_0_0_var(--color-accent-strong)]',
            mentionBlock.isHeading && 'font-semibold'
          )}
        >
          {mentionBlock.text}
        </p>
      )}
    </div>
  )
}

export default PageMentionExcerptBlocks
