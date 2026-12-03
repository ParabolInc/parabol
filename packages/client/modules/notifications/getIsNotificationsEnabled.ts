const getIsNotificationsEnabled = (
  organizations: ReadonlyArray<{readonly isNotificationsEnabled: boolean}> | null | undefined
) => !!organizations?.some(({isNotificationsEnabled}) => isNotificationsEnabled)

export default getIsNotificationsEnabled
