import graphql from 'babel-plugin-relay/macro'
import {createOperationDescriptor, getRequest, type IEnvironment} from 'relay-runtime'
import type {warmPageDocQuery} from '../__generated__/warmPageDocQuery.graphql'
import {providerManager} from '../tiptap/providerManager'

// Reads what the page's own query stores, so it only matches once that query has answered
const query = graphql`
  query warmPageDocQuery($pageId: ID!) {
    public {
      page(pageId: $pageId) {
        access {
          viewer
          public
        }
      }
    }
  }
`

// A page's text arrives over Yjs, and the page opens its doc only once its code has loaded and it has rendered. Opening
// the doc as soon as the page's query says the viewer can see the page overlaps the sync with that. Waiting for that
// answer keeps an id the server never issued, or a page the viewer can't open, away from Yjs, which logs both
const warmPageDoc = (environment: IEnvironment, pageId: string) => {
  const snapshot = environment.lookup(
    createOperationDescriptor(getRequest(query), {pageId}).fragment
  )
  if (snapshot.isMissingData) return
  const access = (snapshot.data as warmPageDocQuery['response']).public.page?.access
  if (!access?.viewer && !access?.public) return
  // the page registers this provider when it renders, and one it never registers is destroyed after 10s
  providerManager.get(pageId)
}

export default warmPageDoc
