// A program's view of the server: the public API, with a session or an app token, certificate checked.
import { randomBytes } from 'node:crypto';
import type { Server } from './server';

export const password = () => `pw-${randomBytes(12).toString('hex')}`;

export class Api {
  private constructor(readonly server: Server, private readonly headers: Record<string, string>) {}

  static token = (server: Server, token: string) => new Api(server, { Authorization: `Bearer ${token}` });

  static async signIn(server: Server, address: string, secret: string): Promise<Api> {
    const answer = await fetch(`${server.url}/api/v1/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ address, password: secret }),
    });
    if (!answer.ok) throw new Error(`sign in: ${answer.status} ${await answer.text()}`);
    const cookie = answer.headers.getSetCookie()[0].split(';')[0];
    return new Api(server, { Cookie: cookie, 'X-CSRF-Token': ((await answer.json()) as any).csrfToken });
  }

  raw(method: string, url: string, body?: unknown, headers: Record<string, string> = {}) {
    const form = body instanceof FormData;
    return fetch(this.server.url + url, {
      method,
      headers: { ...this.headers, ...(body && !form ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: form ? body : body ? JSON.stringify(body) : undefined,
    }).catch((error: Error) => {
      throw new Error(`${method} ${url}: ${String((error.cause as Error | undefined)?.message ?? error.message)}`, { cause: error });
    });
  }

  async call<T = any>(method: string, url: string, body?: unknown, headers?: Record<string, string>): Promise<T> {
    const answer = await this.raw(method, url, body, headers);
    const text = await answer.text();
    if (!answer.ok) throw new Error(`${method} ${url}: ${answer.status} ${text}`);
    return (answer.headers.get('content-type')?.includes('json') ? JSON.parse(text) : text) as T;
  }

  get = <T = any>(url: string) => this.call<T>('GET', url);
  post = <T = any>(url: string, body: unknown, headers?: Record<string, string>) => this.call<T>('POST', url, body, headers);

  async token(name: string, scopes = ['mail.read', 'mail.send', 'mail.modify']): Promise<string> {
    return (await this.post('/api/v1/tokens', { name, scopes })).token;
  }

  async upload(name: string, content: Buffer | string, type = 'application/octet-stream'): Promise<string> {
    const form = new FormData();
    form.set('file', new Blob([content], { type }), name);
    return (await this.post('/api/v1/attachments', form)).id;
  }

  async download(id: string): Promise<Buffer> {
    const answer = await this.raw('GET', `/api/v1/attachments/${id}`);
    if (!answer.ok) throw new Error(`download: ${answer.status}`);
    return Buffer.from(await answer.arrayBuffer());
  }

  /** Every message of a search, page after page. */
  async all(query = '', label = ''): Promise<any[]> {
    const items: any[] = [];
    let cursor = '';
    do {
      const page = await this.get(`/api/v1/messages?limit=200&q=${encodeURIComponent(query)}${label ? `&label=${label}` : ''}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
      items.push(...page.items);
      cursor = page.nextCursor ?? '';
    } while (cursor);
    return items;
  }
}
