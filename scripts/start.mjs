import { openSync, closeSync, mkdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import 'dotenv/config'
import { spawnSync } from 'node:child_process'
process.env.DATABASE_URL ||= 'file:./autohub.db'
const run = (path, ...args) => {
  const result = spawnSync(process.execPath, [path, ...args], { stdio: 'inherit' })
  if (result.status !== 0) process.exit(result.status || 1)
}
if (!process.argv.includes('--serve')) {
  await import('./generate.mjs')
  if (!process.argv.includes('--dev') && !process.argv.includes('--setup'))
    run('node_modules/vite/bin/vite.js', 'build')
}
const dbPath = resolve('backend/prisma', process.env.DATABASE_URL.slice(5).split('?')[0])
mkdirSync(dirname(dbPath), { recursive: true })
closeSync(openSync(dbPath, 'a'))
run('node_modules/prisma/build/index.js', 'migrate', 'deploy')
run('--import', 'tsx', 'backend/prisma/seed.ts')
if (process.argv.includes('--setup')) process.exit(0)
if (process.argv.includes('--dev'))
  await (await import('vite')).createServer().then(async (server) => {
    await server.listen()
    server.printUrls()
  })
await import('tsx/esm')
await import('../backend/src/server.ts')
