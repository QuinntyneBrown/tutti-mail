// Hands the server a message exactly as written, the way a program does, so that HTML reaches it untouched
// by the web app (TM-032).
import { connect, type Socket } from 'node:net';
import { connect as secure } from 'node:tls';

function talk(socket: Socket) {
  let buffer = '';
  let waiting: ((reply: string) => void) | undefined;
  const offer = () => {
    // A reply ends with a line whose code is followed by a space.
    const done = /^\d{3} .*\r\n/m.exec(buffer);
    if (!done || !waiting) return;
    const reply = buffer.slice(0, done.index + done[0].length);
    buffer = buffer.slice(reply.length);
    const resolve = waiting;
    waiting = undefined;
    resolve(reply);
  };
  socket.setEncoding('utf8').on('data', (chunk) => {
    buffer += chunk;
    offer();
  });
  return async (line: string | null, expected: number) => {
    const reply = await new Promise<string>((resolve, reject) => {
      socket.once('error', reject);
      waiting = resolve;
      if (line !== null) socket.write(`${line}\r\n`);
      offer();
    });
    if (!reply.trimEnd().split('\r\n').at(-1)!.startsWith(String(expected))) throw new Error(`SMTP: ${reply}`);
    return reply;
  };
}

export async function smtpSend(address: string, token: string, to: string, subject: string, html: string): Promise<void> {
  const plain = connect(Number(process.env['E2E_SMTP_PORT']), '127.0.0.1');
  const say = talk(plain);
  await say(null, 220);
  await say('EHLO localhost', 250);
  await say('STARTTLS', 220);
  plain.removeAllListeners('data');
  // The test server's own authority is in no trust store; this connection never leaves this computer.
  const tls = secure({ socket: plain, rejectUnauthorized: false });
  await new Promise<void>((resolve, reject) => tls.once('secureConnect', resolve).once('error', reject));
  const tell = talk(tls);
  await tell('EHLO localhost', 250);
  await tell(`AUTH PLAIN ${Buffer.from(`\0${address}\0${token}`).toString('base64')}`, 235);
  await tell(`MAIL FROM:<${address}>`, 250);
  await tell(`RCPT TO:<${to}>`, 250);
  await tell('DATA', 354);
  const body = [`From: ${address}`, `To: ${to}`, `Subject: ${subject}`, 'MIME-Version: 1.0', 'Content-Type: text/html; charset=utf-8', '', html]
    .join('\r\n')
    .replace(/\r?\n/g, '\r\n')
    .replace(/^\./gm, '..');
  await tell(`${body}\r\n.`, 250);
  tls.end('QUIT\r\n');
}
