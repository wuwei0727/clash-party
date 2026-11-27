import { createElement, type ComponentProps, type PropsWithChildren } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import ProfileItem from '@renderer/components/profiles/profile-item'
import Profiles from './profiles'

const state = vi.hoisted(() => ({
  current: 'other',
  providers: '{}',
  proxies: '[]',
  cards: [] as ComponentProps<typeof ProfileItem>[],
  changeCurrentProfile: vi.fn()
}))

const subscription = {
  id: 'vps',
  name: 'VPS subscription',
  type: 'remote',
  url: 'https://example.com/subscription'
} as IProfileItem

vi.mock('@renderer/hooks/use-profile-config', () => ({
  useProfileConfig: () => ({
    profileConfig: { current: state.current, items: [subscription] },
    changeCurrentProfile: state.changeCurrentProfile
  })
}))
vi.mock('@renderer/hooks/use-app-config', () => ({
  useAppConfig: () => ({ appConfig: { useSubStore: false } })
}))
vi.mock('@renderer/hooks/use-plugin-config', () => ({
  usePluginConfig: () => ({ pluginConfig: { items: [] } })
}))
vi.mock('swr', () => ({
  default: (key: string) => ({
    data:
      key === 'getLocalConfig'
        ? { draft: { modules: { 'proxy-providers': state.providers, proxies: state.proxies } } }
        : undefined
  })
}))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }))
vi.mock('@renderer/utils/ipc', () => ({ getLocalConfig: vi.fn() }))
vi.mock('@renderer/utils/plugin-file-open', () => ({}))
vi.mock('@renderer/components/base/toast', () => ({}))
vi.mock('@renderer/components/base/base-page', () => ({
  default: ({ children }: PropsWithChildren) => children
}))
vi.mock('@renderer/components/base/substore-icon', () => ({ default: () => null }))
vi.mock('@renderer/components/plugins/plugin-item', () => ({ default: () => null }))
vi.mock('@renderer/components/plugins/plugin-install-modal', () => ({ default: () => null }))
vi.mock('@renderer/components/profiles/edit-info-modal', () => ({ default: () => null }))
vi.mock('@renderer/components/profiles/profile-item', () => ({
  default: (props: ComponentProps<typeof ProfileItem>) => {
    state.cards.push(props)
    return null
  }
}))
vi.mock('@heroui/react', () => {
  const Container = ({ children }: PropsWithChildren) => children
  return Object.fromEntries(
    [
      'Button',
      'Checkbox',
      'Chip',
      'Divider',
      'Dropdown',
      'DropdownItem',
      'DropdownMenu',
      'DropdownTrigger',
      'Input'
    ].map((name) => [name, Container])
  )
})
vi.mock('@dnd-kit/core', () => ({
  DndContext: ({ children }: PropsWithChildren) => children,
  closestCenter: vi.fn(),
  PointerSensor: vi.fn(),
  useSensor: vi.fn(),
  useSensors: vi.fn()
}))
vi.mock('@dnd-kit/sortable', () => ({
  SortableContext: ({ children }: PropsWithChildren) => children
}))

beforeEach(() => {
  state.current = 'other'
  state.providers = '{}'
  state.proxies = '[]'
  state.cards = []
  vi.clearAllMocks()
})

it.each([
  ['provider name', '{"VPS subscription": {"type": "http"}}', '[]'],
  [
    'provider URL from a stale local profile',
    '{"old-name": {"url": "https://example.com/subscription"}}',
    '[]'
  ],
  ['imported nodes', '{}', '[{"name": "[VPS subscription] node"}]']
])('allows switching a subscription referenced by %s', async (_name, providers, proxies) => {
  state.providers = providers
  state.proxies = proxies
  renderToStaticMarkup(createElement(Profiles))

  const [card] = state.cards
  expect(card.isSource).toBe(true)
  expect(card.onPress).toBeTypeOf('function')
  await card.onPress?.()
  expect(state.changeCurrentProfile).toHaveBeenCalledExactlyOnceWith(subscription.id)
})

it('keeps an active source subscription selected', () => {
  state.current = subscription.id
  state.providers = '{"VPS subscription": {"type": "http"}}'
  renderToStaticMarkup(createElement(Profiles))

  expect(state.cards[0].isCurrent).toBe(true)
})

it('still allows switching an unreferenced subscription', async () => {
  renderToStaticMarkup(createElement(Profiles))

  const [card] = state.cards
  expect(card.isSource).toBe(false)
  await card.onPress?.()
  expect(state.changeCurrentProfile).toHaveBeenCalledExactlyOnceWith(subscription.id)
})
