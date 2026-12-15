// Minimal one-process test sink. No forwarding, network delivery or log output.
// Bind the loopback listener only while the recovery test is running.
import { createServer } from 'node:net'
import { createInterface } from 'node:readline'
import { once } from 'node:events'

export async function recoveryMail() {
  let resolve
  const received = new Promise(done => { resolve = done })
  const server = createServer(socket => {
    let message = null
    const reply = line => socket.write(line + '\r\n')
    reply('220 localhost ESMTP')
    createInterface({input:socket}).on('line', line => {
      if (message !== null) {
        if (line !== '.') { message += line + '\n'; return }
        resolve(message)
        message = null
      } else if (line === 'DATA') {
        message = ''
        return reply('354 Send mail')
      } else if (line === 'QUIT') return socket.end('221 Bye\r\n')
      reply('250 OK')
    })
  })
  server.listen(55489, '127.0.0.1')
  await once(server, 'listening')
  return {
    close: () => server.close(),
    async open() {
      const mail = (await received).replace(/=\n/g,'').replace(/=([A-F\d]{2})/gi, (_, h) => String.fromCharCode(parseInt(h,16)))
      const link = mail.match(/http:\/\/127\.0\.0\.1:55487\/verify\?[^"\s<>]+/)?.[0]
      if (!link) throw Error('No local verification link in the test message')
      const verify = async () => {
        const response = await fetch(link.replaceAll('&amp;', '&'), {redirect:'manual'})
        const url = new URL(response.headers.get('location'))
        if (url.origin !== 'http://127.0.0.1:4174') throw Error('Unexpected recovery redirect')
        return url.href
      }
      return verify
    }
  }
}
