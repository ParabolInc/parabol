/* Puts a preload method on every lazy component */
import {type ComponentProps, type ComponentType, createElement, lazy, useState} from 'react'

type ImportThunk<T> = () => Promise<{default: T}>

export type LazyPreload<T extends ComponentType<any>> = ComponentType<ComponentProps<T>> & {
  preload: ImportThunk<T>
}

/**
 * A lazy-preloadable component for heterogeneous component maps.
 * Use instead of LazyPreload<any> — avoids React 18's
 * CustomComponentPropsWithRef conditional type chain that the
 * native compiler cannot resolve when the type parameter is `any`.
 */
export type LazyPreloadedComponent = ComponentType<any> & {
  preload: () => Promise<{default: ComponentType<any>}>
}

// preload resolves to the whole module, so a caller can reach the module's other exports
const lazyPreload = <TModule extends {default: ComponentType<any>}>(
  thunk: () => Promise<TModule>
) => {
  let loadedComponent: TModule['default'] | undefined
  const preload = () =>
    thunk().then((module) => {
      loadedComponent = module.default
      return module
    })
  const LazyComponent = lazy(preload)
  // React.lazy suspends on its first render even after its code has loaded, and React can then hold the nearest
  // Suspense fallback for up to 300ms, so an instance that mounts once the code is in renders it directly. Each
  // instance keeps the type it mounted with, because switching types later would remount the component
  const LazyPreloadComponent = (props: ComponentProps<TModule['default']>) => {
    const [mountedComponent] = useState(() => loadedComponent)
    return mountedComponent
      ? createElement(mountedComponent, props)
      : createElement(LazyComponent, props)
  }
  return Object.assign(LazyPreloadComponent, {preload})
}

export default lazyPreload
