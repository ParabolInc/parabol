import {lazy, Suspense} from 'react'

const PageMentionExcerptBlocks = lazy(
  () => import(/* webpackChunkName: 'PageMentionExcerptBlocks' */ './PageMentionExcerptBlocks')
)

interface Props {
  excerpt: string | null
}

const PageMentionExcerpt = ({excerpt}: Props) => {
  if (excerpt === null) {
    return <p className='m-0 text-fg-secondary text-sm'>The mention was removed from this Page.</p>
  }
  return (
    <Suspense fallback={<div className='h-[22px]' />}>
      <PageMentionExcerptBlocks markdown={excerpt} />
    </Suspense>
  )
}

export default PageMentionExcerpt
