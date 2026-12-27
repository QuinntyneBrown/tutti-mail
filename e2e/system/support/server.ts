// The released server as a process: start, kill without warning, start again, back up and restore.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import path from 'node:path';
import { local, sandboxed } from './sandbox';

export const work = process.env['SYSTEM_WORK']!;
const release = process.env['SYSTEM_RELEASE']!;
const exe = process.platform === 'win32' ? '.exe' : '';
export const serverProgram = path.join(release, 'app', `TuttiMail.Server${exe}`);
export const mailProgram = path.join(release, 'tools', `tutti-mail${exe}`);

export const freePort = () =>
  new Promise<number>((resolve) => {
    const probe = createServer().listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as { port: number };
      probe.close(() => resolve(port));
    });
  });

export class Server {
  private child?: ChildProcess;
  private stopping = false;
  /** Set when the process ended without being asked to: a crash, or the sandbox. */
  died = '';
  /** Every other end of every connection the process was seen to have (macOS). */
  readonly peers = new Set<string>();
  private watch?: NodeJS.Timeout;

  private constructor(readonly data: string, readonly port: number, readonly smtpPort: number) {}

  static async create(data: string): Promise<Server> {
    return new Server(data, await freePort(), await freePort());
  }

  get url() {
    return `https://localhost:${this.port}`;
  }
  get ca() {
    return path.join(this.data, 'certs', 'ca.crt');
  }
  get log() {
    return `${this.data}.log`;
  }
  logs = () => (existsSync(this.log) ? readFileSync(this.log, 'utf8') : '');

  async start(): Promise<number> {
    const [command, args] = local(serverProgram, [
      `--Data=${this.data}`, '--Listen=127.0.0.1', `--Port=${this.port}`, `--SmtpPort=${this.smtpPort}`, '--ComputerName=testbox',
    ]);
    const began = Date.now();
    this.stopping = false;
    this.died = '';
    const child = spawn(command, args, { cwd: work, stdio: ['ignore', 'pipe', 'pipe'] });
    this.child = child;
    child.stdout!.on('data', (chunk) => appendFileSync(this.log, chunk));
    child.stderr!.on('data', (chunk) => appendFileSync(this.log, chunk));
    child.once('exit', (code, signal) => {
      if (!this.stopping) this.died = `the server ended by itself (${signal ?? code})`;
    });
    for (;;) {
      if (this.died) throw new Error(`${this.died}\n${this.logs().slice(-3000)}`);
      try {
        const health = await fetch(`${this.url}/api/v1/health`);
        if (health.ok) break;
      } catch {
        // Not listening yet.
      }
      if (Date.now() - began > 60_000) throw new Error(`The server did not start.\n${this.logs().slice(-3000)}`);
      await new Promise((done) => setTimeout(done, 50));
    }
    if (sandboxed) this.watch = setInterval(() => this.look(), 500);
    return Date.now() - began;
  }

  /** Records who the process is connected to, as a second witness beside the sandbox. */
  look() {
    if (!this.child?.pid) return;
    const seen = spawnSync('lsof', ['-a', '-p', String(this.child.pid), '-i', '-n', '-P', '-Fn'], { encoding: 'utf8' });
    for (const line of seen.stdout.split('\n')) {
      const peer = line.startsWith('n') ? line.slice(1).split('->')[1] : undefined;
      if (peer) this.peers.add(peer.replace(/:\d+$/, ''));
    }
  }

  private async end(signal: NodeJS.Signals) {
    clearInterval(this.watch);
    const child = this.child;
    if (!child || child.exitCode !== null || child.signalCode !== null) return;
    this.stopping = true;
    const gone = new Promise((done) => child.once('exit', done));
    child.kill(signal);
    await gone;
  }

  /** As a power cut would: no chance to finish or tidy up. */
  kill = () => this.end('SIGKILL');
  stop = () => this.end('SIGTERM');

  command(...args: string[]) {
    const [command, full] = local(serverProgram, args);
    return spawnSync(command, full, { cwd: work, encoding: 'utf8' });
  }
}
