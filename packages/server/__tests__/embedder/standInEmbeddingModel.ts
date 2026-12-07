import type {ModelId} from '../../../embedder/ai_models/modelIdDefinitions'

// Tests use this second model to exercise a fill without depending on an optional provider.
export const STAND_IN_MODEL_ID = 'Parabol/stand-in-embeddings' as string as ModelId

export const mockModelIdDefinitionsWithStandIn = () => {
  const actual = jest.requireActual<
    typeof import('../../../embedder/ai_models/modelIdDefinitions')
  >('../../../embedder/ai_models/modelIdDefinitions')
  const harrier = actual.modelIdDefinitions['Parabol/harrier-oss-v1-270m-ONNX-INT8']
  return {
    ...actual,
    modelIdDefinitions: {
      ...actual.modelIdDefinitions,
      [STAND_IN_MODEL_ID]: {...harrier, tableSuffix: 'standIn'}
    }
  }
}
