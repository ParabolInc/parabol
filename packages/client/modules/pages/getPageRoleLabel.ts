import type {PageRoleEnum} from '../../__generated__/useUpdatePageAccessMutation.graphql'
import pageRoleOptions from './pageRoleOptions'

const getPageRoleLabel = (role: PageRoleEnum) =>
  pageRoleOptions.find(({value}) => value === role)!.label

export default getPageRoleLabel
