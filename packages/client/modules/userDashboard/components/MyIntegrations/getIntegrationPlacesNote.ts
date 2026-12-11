interface PlacesNoteInput {
  /** true while the viewer is making this login their default */
  isDefault: boolean
  /** What the viewer's current default login is called; undefined when they have none */
  defaultName: string | undefined
  serviceTitle: string
}

/** Tells the viewer what happens on the teams their choice does not name */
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
