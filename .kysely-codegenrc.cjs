const models = JSON.parse(process.env.AI_EMBEDDING_MODELS || '[]')
const openAIOnly =
  models.length > 0 && models.every(({model}) => model.split(':')[1] === 'text-embedding-3-small')

// Both models have the same table schema. Keep one set of generated types, even after a model switch.
module.exports = {
  excludePattern: openAIOnly
    ? 'public.Embeddings*_harrier270m'
    : 'public.Embeddings*_openai_te3_small'
}
