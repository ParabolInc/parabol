import {cn} from '../../../ui/cn'
import getPagePreviewBlocks from './getPagePreviewBlocks'

interface Props {
  markdown: string
}

const PagePreviewExcerpt = ({markdown}: Props) => {
  const blocks = getPagePreviewBlocks(markdown)
  if (blocks.length === 0) return null
  return (
    <div className='mt-2 flex flex-col gap-2 text-sm leading-[22px]'>
      {blocks.map((block, blockIndex) => {
        if (block.kind === 'text') {
          return (
            <p
              key={blockIndex}
              className={cn('m-0 line-clamp-3 text-fg-primary', block.isHeading && 'font-semibold')}
            >
              {block.text}
            </p>
          )
        }
        const ListTag = block.isOrdered ? 'ol' : 'ul'
        return (
          <ListTag key={blockIndex} className='m-0 pl-5 text-fg-secondary'>
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex}>
                <span className='line-clamp-2'>{item}</span>
              </li>
            ))}
          </ListTag>
        )
      })}
    </div>
  )
}

export default PagePreviewExcerpt
