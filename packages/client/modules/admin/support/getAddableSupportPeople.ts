interface SupportPerson {
  userId: string
  name: string
  email: string
}

const getAddableSupportPeople = <Person extends SupportPerson>(
  people: readonly Person[],
  memberUserIds: readonly string[],
  search: string
): Person[] => {
  const memberIds = new Set(memberUserIds)
  const normalizedSearch = search.toLowerCase()
  return people
    .filter(
      ({userId, name, email}) =>
        !memberIds.has(userId) &&
        (name.toLowerCase().includes(normalizedSearch) ||
          email.toLowerCase().includes(normalizedSearch))
    )
    .sort((a, b) => a.name.localeCompare(b.name, undefined, {sensitivity: 'base'}))
}

export default getAddableSupportPeople
