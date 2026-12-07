const typeIntoInput = (input: HTMLInputElement, value: string) => {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', {bubbles: true}))
}

export default typeIntoInput
