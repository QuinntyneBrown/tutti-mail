// Talks to the real server as a client does. Test passwords are made up per run.
import { expect, type APIRequestContext, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const data = process.env['E2E_DATA']!;
const secrets = path.join(data, 'e2e-owner.json');

export interface Person {
  localPart: string;
  name: string;
  address: string;
  password: string;
}

export const newPassword = () => `pw-${randomBytes(12).toString('hex')}`;

export function rememberOwner(owner: Person): void {
  writeFileSync(secrets, JSON.stringify(owner));
}

export const owner = (): Person => JSON.parse(readFileSync(secrets, 'utf8')) as Person;

/** A signed-in API client for one person, separate from the browser's session. */
export class Client {
  private constructor(
    readonly request: APIRequestContext,
    private readonly csrf: string,
    readonly person: Person,
    readonly close: () => Promise<void>,
  ) {}

  static async signIn(browser: Browser, person: Person): Promise<Client> {
    const context = await browser.newContext({ ignoreHTTPSErrors: true, baseURL: base() });
    const answer = await context.request.post('/api/v1/session', {
      data: { address: person.address, password: person.password },
    });
    expect(answer.status(), await answer.text()).toBe(200);
    return new Client(context.request, (await answer.json()).csrfToken, person, () => context.close());
  }

  async call<T = any>(method: 'get' | 'post' | 'put' | 'patch' | 'delete', url: string, body?: unknown): Promise<T> {
    const answer = await this.request[method](url, { data: body, headers: { 'X-CSRF-Token': this.csrf } });
    expect(answer.ok(), `${method} ${url}: ${answer.status()} ${await answer.text()}`).toBeTruthy();
    const text = await answer.text();
    return (text && answer.headers()['content-type']?.includes('json') ? JSON.parse(text) : undefined) as T;
  }

  /** Sends at once and returns the sender's copy's id. */
  async send(to: string[], subject: string, text: string, more: Record<string, unknown> = {}): Promise<string> {
    const made = await this.call('post', '/api/v1/send', { to, subject, text, ...more });
    return made.messageId;
  }

  async upload(name: string, type: string, content: Buffer, inline = false): Promise<string> {
    const answer = await this.request.post('/api/v1/attachments', {
      headers: { 'X-CSRF-Token': this.csrf },
      multipart: { file: { name, mimeType: type, buffer: content }, ...(inline ? { inline: 'true' } : {}) },
    });
    expect(answer.status(), await answer.text()).toBe(201);
    return (await answer.json()).id;
  }
}

const base = () => `https://localhost:${process.env['E2E_PORT']}`;

let count = 0;

/** A new household member, so that tests do not see each other's mail. */
export async function member(browser: Browser, name = 'Robin'): Promise<Person> {
  const admin = await Client.signIn(browser, owner());
  const localPart = `${name.toLowerCase().replace(/\W+/g, '.')}.${++count}${randomBytes(2).toString('hex')}`;
  const person = { localPart, name, address: `${localPart}@home.arpa`, password: newPassword() };
  await admin.call('post', '/api/v1/accounts', { localPart, displayName: name, password: person.password });
  await admin.close();
  return person;
}

/** Opens a browser context signed in as the person. */
export async function signedIn(browser: Browser, person: Person, options: Parameters<Browser['newContext']>[0] = {}): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ ignoreHTTPSErrors: true, baseURL: base(), ...options });
  const answer = await context.request.post('/api/v1/session', { data: { address: person.address, password: person.password } });
  expect(answer.status(), await answer.text()).toBe(200);
  return { context, page: await context.newPage() };
}
