import {Extractor} from 'samlify'
import getSAMLEntityId from './getSAMLEntityId'

const isSAMLAudience = ({audienceRestriction}: Extractor.ExtractorResult, samlId: string) => {
  const entityId = getSAMLEntityId(samlId)
  const restrictions = [audienceRestriction ?? []]
    .flat()
    .filter((restriction): restriction is string => typeof restriction === 'string')
  return (
    restrictions.length > 0 &&
    restrictions.every((restriction) => {
      const {audience} = Extractor.extract(restriction, [
        {key: 'audience', localPath: ['AudienceRestriction', 'Audience'], attributes: []}
      ])
      return [audience ?? []].flat().includes(entityId)
    })
  )
}

export default isSAMLAudience
