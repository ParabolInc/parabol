import formatNameList from '../../../utils/formatNameList'

interface SupportMember {
  userId?: string | null
  name: string
  isStaff: boolean
}

const getSupportPeopleLine = (members: readonly SupportMember[], viewerId: string) => {
  const customers = members.filter(({isStaff}) => !isStaff)
  const isViewerInThread = customers.some(({userId}) => userId === viewerId)
  const otherCustomerNames = customers
    .filter(({userId}) => userId !== viewerId)
    .map(({name}) => name)
  const staffNames = members.filter(({isStaff}) => isStaff).map(({name}) => `${name} from Parabol`)
  return formatNameList([
    ...(isViewerInThread ? ['You'] : []),
    ...otherCustomerNames,
    ...staffNames
  ])
}

export default getSupportPeopleLine
