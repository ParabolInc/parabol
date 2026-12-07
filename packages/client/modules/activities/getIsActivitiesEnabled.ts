const getIsActivitiesEnabled = (
  organizations: ReadonlyArray<{readonly isActivitiesEnabled: boolean}> | null | undefined
) => !!organizations?.some(({isActivitiesEnabled}) => isActivitiesEnabled)

export default getIsActivitiesEnabled
