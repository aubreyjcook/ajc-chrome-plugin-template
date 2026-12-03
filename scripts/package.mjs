import { createWriteStream } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ZipArchive } from 'archiver'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const packageJson = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
const archiveName = `${packageJson.name}-${packageJson.version}.zip`
const archivePath = path.join(root, archiveName)

const output = createWriteStream(archivePath)
const archive = new ZipArchive({ zlib: { level: 9 } })

const finished = new Promise((resolve, reject) => {
  output.on('close', resolve)
  output.on('error', reject)
  archive.on('error', reject)
})

archive.pipe(output)
archive.directory(path.join(root, 'dist'), false)
await archive.finalize()
await finished

console.log(`Wrote ${archiveName} (${archive.pointer()} bytes)`)
