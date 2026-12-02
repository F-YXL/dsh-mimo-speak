/**
 * DSH 全局设置页入口的回归护栏：两个配置面（插件页卡片 + 设置页 section）
 * 必须各自持有独立 controller 与 DOM id 前缀，且构建产物里确实接上了
 * settings.section 这个 list slot。
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  PLUGINS_FORM_ID_PREFIX,
  SETTINGS_FORM_ID_PREFIX,
  SETTINGS_SECTION_ID,
  SETTINGS_SECTION_ORDER,
  surfacesAreIndependent,
} from '../lib/node/client/settings-registration.js'

const here = dirname(fileURLToPath(import.meta.url))
const libClientNode = join(here, '..', 'lib', 'node', 'client')
const libClientBundle = join(here, '..', 'lib', 'client.js')

test('两个配置面互不共享 controller 与 id 前缀', () => {
  const controllerA = {}
  const controllerB = {}
  assert.equal(
    surfacesAreIndependent(
      { controller: controllerA, idPrefix: 'x' },
      { controller: controllerA, idPrefix: 'y' },
    ),
    false,
    '同一 controller 的两个面必须判定为不独立',
  )
  assert.equal(
    surfacesAreIndependent(
      { controller: controllerA, idPrefix: 'x' },
      { controller: controllerB, idPrefix: 'x' },
    ),
    false,
    '同一 id 前缀的两个面必须判定为不独立',
  )
  assert.equal(
    surfacesAreIndependent(
      { controller: controllerA, idPrefix: 'x' },
      { controller: controllerB, idPrefix: 'y' },
    ),
    true,
    '不同 controller 且不同 id 前缀的两个面才是独立的',
  )
})

test('设置页 section 的注册常量与双前缀约定', () => {
  assert.equal(SETTINGS_SECTION_ID, 'mimo-speak-settings', '设置页 section id')
  assert.equal(SETTINGS_SECTION_ORDER, 80, '设置页 section 排序在原生页之后')
  assert.equal(PLUGINS_FORM_ID_PREFIX, 'mimo-speak', '插件页沿用历史 DOM id 前缀')
  assert.equal(SETTINGS_FORM_ID_PREFIX, 'mimo-speak-settings', '设置页使用独立 DOM id 前缀')
  assert.notEqual(
    PLUGINS_FORM_ID_PREFIX,
    SETTINGS_FORM_ID_PREFIX,
    '两个面的 DOM id 前缀必须不同',
  )
})

test('构建产物确实把表单接进了 settings.section', () => {
  const index = readFileSync(join(libClientNode, 'index.js'), 'utf8')
  assert.ok(index.includes('settings.section'), 'client/index.js 应注册 settings.section')
  assert.ok(index.includes('SETTINGS_SECTION_ID'), 'client/index.js 应引用 section id 常量')
  assert.ok(index.includes('settingsController'), 'client/index.js 应持有独立 settings controller')
  const bundle = readFileSync(libClientBundle, 'utf8')
  assert.ok(bundle.includes('settings.section'), 'client.js bundle 应包含 settings.section 注册')
  assert.ok(bundle.includes('mimo-speak-settings'), 'client.js bundle 应包含设置页 DOM id 前缀')
})
