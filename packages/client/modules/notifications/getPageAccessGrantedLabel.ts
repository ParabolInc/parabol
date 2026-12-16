import type {PageRoleEnum} from '../../__generated__/useUpdatePageAccessMutation.graphql'

const PAGE_ACCESS_GRANTED_LABELS: Record<PageRoleEnum, string> = {
  owner: 'Granted full access',
  editor: 'Granted edit',
  commenter: 'Granted comment',
  viewer: 'Granted view'
}

const getPageAccessGrantedLabel = (role: PageRoleEnum) => PAGE_ACCESS_GRANTED_LABELS[role]

export default getPageAccessGrantedLabel
