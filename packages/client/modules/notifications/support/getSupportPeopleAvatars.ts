import {isNotNull} from '../../../utils/predicates'

interface SupportMember {
  userId?: string | null
  isStaff: boolean
}

const getSupportPeopleAvatars = <Member extends SupportMember>(
  members: readonly Member[],
  viewerId: string
) => {
  const customers = members.filter(({isStaff}) => !isStaff)
  const viewer = customers.find(({userId}) => userId === viewerId)
  const otherCustomers = customers.filter((customer) => customer !== viewer)
  const newestStaff = members.filter(({isStaff}) => isStaff).at(-1)
  const firstPerson = viewer ?? otherCustomers[0]
  const secondPerson = newestStaff ?? otherCustomers[viewer ? 0 : 1]
  return [firstPerson, secondPerson].filter(isNotNull)
}

export default getSupportPeopleAvatars
