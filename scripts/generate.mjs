import { readFileSync, existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const cached = 'node_modules/.prisma/client/schema.prisma'
const source = 'backend/prisma/schema.prisma'
const schema = (f) => readFileSync(f, 'utf8').replace(/\s+/g, '')
if (!existsSync(cached) || schema(cached) !== schema(source)) {
  const r = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', 'generate'], {
    stdio: 'inherit',
  })
  if (r.status !== 0) process.exit(r.status || 1)
}
