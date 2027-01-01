import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

const port = Number(process.env.PORT || 41735)
const files = {
  '/': 'index.html', '/index.html': 'index.html', '/style.css': 'style.css',
  '/app.js': 'app.js', '/physics.js': 'physics.js', '/render.js': 'render.js',
  '/editor.js': 'editor.js',
  '/draft.js': 'draft.js',
  '/forecasts.js': 'forecasts.js',
  '/timeline.js': 'timeline.js', '/logo.svg': 'logo.svg',
}
const types = {html:'text/html', css:'text/css', js:'text/javascript', svg:'image/svg+xml'}
createServer(async (request, response) => {
  const path = request.url.split('?')[0]
  if (!Object.hasOwn(files, path)) return response.writeHead(404).end()
  const file = files[path]
  try {
    const body = await readFile(new URL(file, import.meta.url))
    response.writeHead(200, {'Content-Type': types[file.split('.').pop()], 'Cache-Control': 'no-cache'})
    response.end(body)
  } catch {
    response.writeHead(500).end('Could not read asset')
  }
}).listen(port, '127.0.0.1', () => console.log('Three-Body Lab at http://127.0.0.1:' + port))
