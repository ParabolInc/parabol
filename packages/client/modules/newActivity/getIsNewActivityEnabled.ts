const getIsNewActivityEnabled = (
  organizations: ReadonlyArray<{readonly isNewActivityEnabled: boolean}> | null | undefined
) => !!organizations?.some(({isNewActivityEnabled}) => isNewActivityEnabled)

export default getIsNewActivityEnabled
