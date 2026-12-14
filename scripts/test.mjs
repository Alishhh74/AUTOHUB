import { spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { resolve } from 'node:path'
import { existsSync } from 'node:fs'
const id = randomUUID()
Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_URL: 'file:./test-' + id + '.db',
  PORT: '4192',
  DIST_DIR: resolve('.local', id, 'dist'),
  UPLOAD_DIR: resolve('.local', id, 'uploads'),
  ADMIN_EMAIL: 'admin@example.test',
  ADMIN_PASSWORD: randomUUID(),
  PLAYWRIGHT_CHANNEL:
    process.env.PLAYWRIGHT_CHANNEL ||
    (existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe') ? 'chrome' : ''),
})
function run(...args) {
  const r = spawnSync(process.execPath, args, { stdio: 'inherit' })
  if (r.status !== 0) process.exit(r.status || 1)
}
run('scripts/start.mjs', '--setup')
run('node_modules/vitest/vitest.mjs', 'run', '--config', 'vitest.config.ts')
process.env.NODE_ENV = 'production'
run('node_modules/vite/bin/vite.js', 'build', '--outDir', process.env.DIST_DIR)
process.env.NODE_ENV = 'test'
run('node_modules/@playwright/test/cli.js', 'test')
