interface SupportPerson {
  userId: string
  name: string
}

const getAddableSupportPeople = <Person extends SupportPerson>(
  people: readonly Person[],
  memberUserIds: readonly string[]
): Person[] => {
  const memberIds = new Set(memberUserIds)
  return people
    .filter(({userId}) => !memberIds.has(userId))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, {sensitivity: 'base'}))
}

export default getAddableSupportPeople
