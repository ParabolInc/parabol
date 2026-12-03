import type {PageRoleEnum} from '~/__generated__/PageAccessGrantedContent_notification.graphql'

const PAGE_ROLE_VERBS: Record<PageRoleEnum, string> = {
  owner: 'edit',
  editor: 'edit',
  commenter: 'comment on',
  viewer: 'view'
}

const getPageRoleVerb = (role: PageRoleEnum) => PAGE_ROLE_VERBS[role] ?? 'view'

export default getPageRoleVerb
