import type {PageRoleEnum} from '../../__generated__/useUpdatePageAccessMutation.graphql'
import pageRoleOptions from './pageRoleOptions'

const findPageRoleOption = (role: PageRoleEnum) => pageRoleOptions.find(({value}) => value === role)

const getPageRoleLabel = (role: PageRoleEnum) =>
  (findPageRoleOption(role) ?? findPageRoleOption('viewer')!).label

export default getPageRoleLabel
