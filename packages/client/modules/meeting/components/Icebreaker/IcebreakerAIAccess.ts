export interface IcebreakerAIAccess {
  orgId: string
  /** null on a paid plan, which has no limit */
  starterAIMeetingsLeft: number | null
}
