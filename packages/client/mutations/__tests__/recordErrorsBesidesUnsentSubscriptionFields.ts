import NotificationSubscription from '../../__generated__/NotificationSubscription.graphql'

const getUnsentSubscriptionFieldNames = (sentFieldName: string) =>
  new Set(
    NotificationSubscription.operation.selections
      .flatMap((selection) => (selection.kind === 'LinkedField' ? selection.selections : []))
      .flatMap((selection) =>
        selection.kind === 'LinkedField' && selection.name !== sentFieldName ? [selection.name] : []
      )
  )
const missingFieldWarning =
  /^Warning: RelayResponseNormalizer: Payload did not contain a value for field `(\w+): /

const recordErrorsBesidesUnsentSubscriptionFields = (sentFieldName = 'AddedNotification') => {
  const unsentSubscriptionFieldNames = getUnsentSubscriptionFieldNames(sentFieldName)
  const otherErrors: unknown[][] = []
  jest.spyOn(console, 'error').mockImplementation((...errorArgs: unknown[]) => {
    const [, missingFieldName] = String(errorArgs[0]).match(missingFieldWarning) ?? []
    if (!missingFieldName || !unsentSubscriptionFieldNames.has(missingFieldName)) {
      otherErrors.push(errorArgs)
    }
  })
  return otherErrors
}

export default recordErrorsBesidesUnsentSubscriptionFields
