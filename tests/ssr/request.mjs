import '../register.mjs'
import { Server } from 'node:http'
import { fetchNodeRequestHandler } from 'node-mock-http'
import { site } from '../cms.mjs'

// Снимаем реальный обработчик node-server без открытия порта.
const events = ['uncaughtException', 'unhandledRejection']
const original = new Set(events.flatMap(event => process.listeners(event)))
let handler
const listen = Server.prototype.listen
Server.prototype.listen = function () {
  handler = this.listeners('request')[0]
  return this
}
try {
  await import('../../.output/server/index.mjs')
} finally {
  Server.prototype.listen = listen
  // Nitro логирует исключения сервера, но в тестах они должны завершать процесс с ошибкой.
  for (const event of events) {
    for (const fn of process.listeners(event)) {
      if (!original.has(fn)) process.off(event, fn)
    }
  }
}
if (!handler) throw new Error('Expected Nitro node-server build')

export function request(path) {
  return fetchNodeRequestHandler(handler, site + path, {
    headers: { host: new URL(site).host, accept: path.startsWith('/api/') ? 'application/json' : 'text/html' },
  })
}
