import {type Environment, getSelector, type ReaderFragment} from 'relay-runtime'

const loadFragment = (fragmentName: string): ReaderFragment =>
  jest.requireActual(`../../__generated__/${fragmentName}.graphql`).default

const listFragmentsMissingData = (environment: Environment, readData: unknown): string[] => {
  if (Array.isArray(readData)) {
    return readData.flatMap((item) => listFragmentsMissingData(environment, item))
  }
  if (!readData || typeof readData !== 'object') return []
  const fromFields = Object.entries(readData).flatMap(([fieldName, fieldData]) =>
    fieldName.startsWith('__') ? [] : listFragmentsMissingData(environment, fieldData)
  )
  if (!('__fragments' in readData) || !readData.__fragments) return fromFields
  const fromSpreads = Object.keys(readData.__fragments).flatMap((fragmentName) => {
    const fragment = loadFragment(fragmentName)
    if (fragment.kind !== 'Fragment') return []
    const selector = getSelector(fragment, readData)
    if (selector?.kind !== 'SingularReaderSelector') return []
    const {data, isMissingData} = environment.lookup(selector)
    const missingHere = isMissingData ? [`${fragmentName} on ${selector.dataID}`] : []
    return [...missingHere, ...listFragmentsMissingData(environment, data)]
  })
  return [...fromFields, ...fromSpreads]
}

export default listFragmentsMissingData
