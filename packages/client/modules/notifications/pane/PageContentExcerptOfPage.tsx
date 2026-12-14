import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PageContentExcerptOfPage_page$key} from '../../../__generated__/PageContentExcerptOfPage_page.graphql'
import PageContentExcerpt from './PageContentExcerpt'

interface Props {
  page: PageContentExcerptOfPage_page$key
}

const PageContentExcerptOfPage = ({page: pageRef}: Props) => {
  const {content} = useFragment(
    graphql`
      fragment PageContentExcerptOfPage_page on Page {
        content(format: markdown) @catch(to: RESULT)
      }
    `,
    pageRef
  )
  return content.ok && content.value ? <PageContentExcerpt markdown={content.value} /> : null
}

export default PageContentExcerptOfPage
