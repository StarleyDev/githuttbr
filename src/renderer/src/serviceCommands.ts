import type { ReactNode } from 'react'

/**
 * The palette's actions — every tool and page the app can open — kept where
 * the toolbar search can reach them, so typing "ci run" there offers the CI
 * runs page as well as filtering the graph. The palette is the one source:
 * it publishes its list here whenever the list changes.
 */
export interface ServiceCommand {
  id: string
  title: string
  subtitle?: string
  keywords?: string
  icon: ReactNode
  run: () => void
}

let services: ServiceCommand[] = []

export function setServiceCommands(list: ServiceCommand[]): void {
  services = list
}

export function getServiceCommands(): ServiceCommand[] {
  return services
}
