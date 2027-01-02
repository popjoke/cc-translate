import type { EngineInterface } from 'claude-code'

export const CURRENT_VERSION = '1.3.0'
export const GITHUB_REPO = 'popjoke/cc-translate'
export const REMOTE_MANIFEST_URL = `https://raw.githubusercontent.com/${GITHUB_REPO}/main/.claude-plugin/plugin.json`

export type UpdateState = {
  checking: boolean
  updating: boolean
  latestVersion: string
  hasUpdate: boolean
  lastCheckedAt: number
  statusMessage: string
}

export function createUpdateState(): UpdateState {
  return {
    checking: false,
    updating: false,
    latestVersion: '',
    hasUpdate: false,
    lastCheckedAt: 0,
    statusMessage: '',
  }
}

export function compareSemver(a: string, b: string): number {
  const pa = a
    .replace(/^v/i, '')
    .split('.')
    .map(n => parseInt(n, 10) || 0)
  const pb = b
    .replace(/^v/i, '')
    .split('.')
    .map(n => parseInt(n, 10) || 0)
  const len = Math.max(pa.length, pb.length, 3)
  for (let i = 0; i < len; i++) {
    const da = pa[i] ?? 0
    const db = pb[i] ?? 0
    if (da > db) return 1
    if (da < db) return -1
  }
  return 0
}

async function isOffline($: EngineInterface): Promise<boolean> {
  const flag = (await $.env.get('CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC')) || ''
  return /^(1|true|yes|on)$/i.test(flag.trim())
}

export async function findClaudeCli($: EngineInterface): Promise<string> {
  const home = (await $.env.get('HOME')) || (await $.env.get('USERPROFILE'))
  if (home) {
    for (const name of ['claude.exe', 'claude']) {
      const candidate = `${home.replace(/[\\/]+$/, '')}/.local/bin/${name}`
      if (await $.fs.exists(candidate)) return candidate
    }
  }
  // npm installs on Windows only put a claude.cmd shim on PATH; run the real executable behind it
  const appData = await $.env.get('APPDATA')
  if (appData) {
    const candidate = `${appData.replace(/[\\/]+$/, '')}/npm/node_modules/@anthropic-ai/claude-code/bin/claude.exe`
    if (await $.fs.exists(candidate)) return candidate
  }
  return 'claude'
}

async function getConfigDir($: EngineInterface): Promise<string | undefined> {
  const explicit = await $.env.get('CLAUDE_CONFIG_DIR')
  if (explicit) return explicit.replace(/[\\/]+$/, '')
  const home = (await $.env.get('HOME')) || (await $.env.get('USERPROFILE'))
  return home ? `${home.replace(/[\\/]+$/, '')}/.claude` : undefined
}

type InstallMode =
  | { kind: 'git'; root: string; market?: string; id?: string; scope?: string }
  | { kind: 'marketplace'; id: string; market: string; scope: string }
  | { kind: 'local-copy' }

async function detectInstallMode($: EngineInterface): Promise<InstallMode> {
  const root = $.plugin.root.replace(/\\/g, '/').replace(/\/+$/, '')

  // 1. Direct git checkout
  if (root && (await $.fs.exists(`${root}/.git`))) {
    return { kind: 'git', root }
  }

  // 2. Check Claude Code's marketplace registry (supports github/git AND local git directory marketplaces)
  const cfgDir = await getConfigDir($)
  if (cfgDir) {
    const knownPath = `${cfgDir}/plugins/known_marketplaces.json`
    const installedPath = `${cfgDir}/plugins/installed_plugins.json`
    try {
      if ((await $.fs.exists(knownPath)) && (await $.fs.exists(installedPath))) {
        const known = JSON.parse(await $.fs.read(knownPath)) as Record<
          string,
          { source?: { source?: string; repo?: string; path?: string }; installLocation?: string }
        >
        const installed = JSON.parse(await $.fs.read(installedPath)) as {
          plugins?: Record<string, { scope?: string; installPath?: string }[]>
        }
        for (const [id, rows] of Object.entries(installed.plugins ?? {})) {
          if (!id.startsWith('cc-translate@')) continue
          const market = id.slice(id.indexOf('@') + 1)
          const entry = known[market]
          const src = entry?.source
          const scope = rows?.[0]?.scope || 'user'
          if (src?.source === 'github' || src?.source === 'git') {
            return { kind: 'marketplace', id, market, scope }
          }
          if (src?.source === 'directory') {
            const dir = (src.path || entry?.installLocation || '').replace(/\\/g, '/').replace(/\/+$/, '')
            if (dir && (await $.fs.exists(`${dir}/.git`))) {
              return { kind: 'git', root: dir, market, id, scope }
            }
          }
        }
      }
    } catch {
      // fall through
    }
  }

  // 3. Local unzipped copy (e.g. friends ZIP) -> migrate cleanly to GitHub marketplace
  return { kind: 'local-copy' }
}

export async function checkGitHubUpdate(
  $: EngineInterface,
  state: UpdateState,
  force = false,
): Promise<{ hasUpdate: boolean; latestVersion: string; message: string }> {
  if (state.checking) {
    return { hasUpdate: state.hasUpdate, latestVersion: state.latestVersion, message: 'Checking for updates…' }
  }
  if (!force && (await isOffline($))) {
    return { hasUpdate: false, latestVersion: '', message: 'Offline mode enabled' }
  }

  let now = 0
  try {
    now = await $.clock.now()
  } catch {
    now = 0
  }
  if (!force && state.lastCheckedAt > 0 && now > 0 && now - state.lastCheckedAt < 30 * 60 * 1000) {
    return { hasUpdate: state.hasUpdate, latestVersion: state.latestVersion, message: state.statusMessage }
  }

  state.checking = true
  try {
    const res = await $.http.fetch(REMOTE_MANIFEST_URL, {
      method: 'GET',
      headers: { accept: 'application/json', 'cache-control': 'no-cache' },
    })
    if (!res.ok) {
      throw new Error(`GitHub returned HTTP ${res.status}`)
    }
    const manifest = JSON.parse(res.text) as { version?: string }
    const remoteVer = typeof manifest.version === 'string' ? manifest.version.trim() : ''
    if (!remoteVer) throw new Error('Remote manifest missing version')

    const hasUpdate = compareSemver(remoteVer, CURRENT_VERSION) > 0
    state.latestVersion = remoteVer
    state.hasUpdate = hasUpdate
    state.lastCheckedAt = now
    state.statusMessage = hasUpdate
      ? `New version v${remoteVer} available (current v${CURRENT_VERSION}) / 发现新版本 v${remoteVer}`
      : `Up to date (v${CURRENT_VERSION}) / 已是最新版本`
    $.ui.invalidate('ui.render')
    return { hasUpdate, latestVersion: remoteVer, message: state.statusMessage }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    if (force) {
      state.statusMessage = `Update check failed / 检查更新失败: ${msg}`
      $.ui.invalidate('ui.render')
    }
    return { hasUpdate: state.hasUpdate, latestVersion: state.latestVersion, message: state.statusMessage || msg }
  } finally {
    state.checking = false
  }
}

async function triggerDeferredHotReload($: EngineInterface): Promise<void> {
  try {
    const surfaces = await $.session.surfaces()
    if (surfaces.includes('terminal')) {
      await $.command.run({ command: 'reload-plugins' })
      return
    }
  } catch {
    // Fallback toast below if session is busy
  }
  await $.ui.toast('cc-translate: Updated · Run /reload-plugins to apply / 已更新，请执行 /reload-plugins 生效')
}

export async function performGitHubUpdate($: EngineInterface, state: UpdateState): Promise<string> {
  if (state.updating) return 'Update already in progress / 正在更新中…'
  state.updating = true
  state.statusMessage = 'Updating from GitHub… / 正在从 GitHub 拉取更新…'
  $.ui.invalidate('ui.render')

  try {
    const check = await checkGitHubUpdate($, state, true)
    const mode = await detectInstallMode($)
    const gitEnv = { GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'Never' }

    if (mode.kind === 'git') {
      const pull = await $.process.run(['git', 'pull', '--ff-only', 'origin', 'main'], {
        cwd: mode.root,
        env: gitEnv,
        timeoutMs: 60000,
      })
      if (pull.exitCode !== 0) {
        const detail = (pull.stderr || pull.stdout || '').trim().split(/\r?\n/)[0] || `exit ${pull.exitCode}`
        throw new Error(`git pull failed (${detail}). Run "git pull" in ${mode.root}.`)
      }
      // If Claude Code also cached this local git directory marketplace, refresh its cache
      if (mode.market && mode.id) {
        const cli = await findClaudeCli($)
        await $.process.run([cli, 'plugin', 'marketplace', 'update', mode.market], { env: gitEnv, timeoutMs: 60000 }).catch(() => undefined)
        await $.process.run([cli, 'plugin', 'update', mode.id, '--scope', mode.scope || 'user', '--json'], { env: gitEnv, timeoutMs: 60000 }).catch(() => undefined)
      }
      const already = /already up[- ]to[- ]date/i.test(pull.stdout)
      if (already && !check.hasUpdate) {
        state.hasUpdate = false
        state.statusMessage = `Already up to date (v${CURRENT_VERSION}) / 已是最新版本`
        $.ui.invalidate('ui.render')
        return state.statusMessage
      }
    } else if (mode.kind === 'marketplace') {
      const cli = await findClaudeCli($)
      const refresh = await $.process.run([cli, 'plugin', 'marketplace', 'update', mode.market], {
        env: gitEnv,
        timeoutMs: 90000,
      })
      if (refresh.exitCode !== 0) {
        throw new Error('Failed to refresh GitHub marketplace / 刷新插件市场失败')
      }
      const upd = await $.process.run([cli, 'plugin', 'update', mode.id, '--scope', mode.scope, '--json'], {
        env: gitEnv,
        timeoutMs: 90000,
      })
      if (upd.exitCode !== 0) {
        throw new Error('Failed to update cc-translate / 更新插件失败')
      }
    } else {
      // Local unzipped copy -> migrate cleanly to GitHub marketplace
      const cli = await findClaudeCli($)
      await $.process
        .run([cli, 'plugin', 'marketplace', 'remove', 'cc-translate'], {
          env: gitEnv,
          timeoutMs: 30000,
        })
        .catch(() => undefined)
      const inst = await $.process.run(
        [cli, 'plugin', 'install', 'cc-translate', '--marketplace', GITHUB_REPO, '-y'],
        { env: gitEnv, timeoutMs: 90000 },
      )
      if (inst.exitCode !== 0) {
        throw new Error(`Failed to install from GitHub (${GITHUB_REPO}) / 从 GitHub 更新失败`)
      }
    }

    state.hasUpdate = false
    const verTag = state.latestVersion ? `v${state.latestVersion}` : 'latest'
    state.statusMessage = `Updated to ${verTag} · Reloading plugins… / 已从 GitHub 更新至 ${verTag}，正在热重载…`
    $.ui.invalidate('ui.render')

    // Defer /reload-plugins until after the current /translate command returns so it cannot deadlock
    $.clock.after(150, () => {
      void triggerDeferredHotReload($)
    })
    return state.statusMessage
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    state.statusMessage = `Update failed / 更新失败: ${msg}`
    $.ui.invalidate('ui.render')
    return state.statusMessage
  } finally {
    state.updating = false
    $.ui.invalidate('ui.render')
  }
}
