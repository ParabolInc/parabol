interface PlacesNoteInput {
  isDefault: boolean
  defaultName: string | undefined
  serviceTitle: string
}

const getIntegrationPlacesNote = ({isDefault, defaultName, serviceTitle}: PlacesNoteInput) => {
  if (isDefault) {
    return defaultName
      ? `Nothing moves today: ${defaultName} keeps the organizations you are in now.`
      : 'Every team that has no other login will use this one.'
  }
  return defaultName
    ? `Every other team uses the default, ${defaultName}.`
    : `Every other team has no ${serviceTitle} login.`
}

export default getIntegrationPlacesNote
