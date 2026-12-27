// The other ways in: the `tutti-mail` command, the MCP tools over both transports, and a script using curl.
import { Client as McpClient } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { local, sandboxed } from './sandbox';
import { mailProgram, work, type Server } from './server';

export interface Ran {
  code: number | null;
  out: string;
  err: string;
}

export function run(command: string, args: string[], options: { env?: Record<string, string>; input?: string } = {}): Promise<Ran> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: work, env: { PATH: process.env['PATH']!, HOME: work, ...options.env } });
    let out = '';
    let err = '';
    child.stdout.setEncoding('utf8').on('data', (chunk) => (out += chunk));
    child.stderr.setEncoding('utf8').on('data', (chunk) => (err += chunk));
    child.once('error', reject);
    child.once('close', (code, signal) => resolve({ code: signal ? null : code, out, err: err + (signal ? `\nkilled by ${signal}` : '') }));
    child.stdin.end(options.input ?? '');
  });
}

// Under the sandbox the tools go to 127.0.0.1 over IPv4 sockets: the sandbox does not count .NET's
// IPv4-mapped IPv6 loopback as this computer, and even "localhost" is a name lookup it would stop.
export const toolEnv = (server: Server, token: string) => ({
  TMAIL_URL: sandboxed ? `https://127.0.0.1:${server.port}` : server.url,
  TMAIL_TOKEN: token,
  TMAIL_CA_FILE: server.ca,
  ...(sandboxed ? { DOTNET_SYSTEM_NET_DISABLEIPV6: '1' } : {}),
});

export const tmail = (server: Server, token: string, args: string[], input?: string) => {
  const [command, full] = local(mailProgram, args);
  return run(command, full, { env: toolEnv(server, token), input });
};

let messages = 0;

/** A script that sends by SMTP with curl, as a backup job might. The token goes in on standard input. */
export function smtpScript(server: Server, from: string, token: string, to: string[], subject: string, body = 'Sent by a script.'): Promise<Ran> {
  const file = path.join(work, `script-${++messages}.eml`);
  writeFileSync(file, [`From: ${from}`, `To: ${to.join(', ')}`, `Subject: ${subject}`, `Message-ID: <${Date.now()}.${messages}@home.arpa>`, '', body, ''].join('\r\n'));
  const settings = [
    `url = "smtp://localhost:${server.smtpPort}"`,
    'ssl-reqd',
    `cacert = "${server.ca}"`,
    `user = "${from}:${token}"`,
    `mail-from = "${from}"`,
    ...to.map((address) => `mail-rcpt = "${address}"`),
    `upload-file = "${file}"`,
  ].join('\n');
  const [command, full] = local('/usr/bin/curl', ['--silent', '--show-error', '--noproxy', '*', '--max-time', '30', '-v', '--config', '-']);
  return run(process.platform === 'win32' ? 'curl' : command, process.platform === 'win32' ? ['--silent', '--show-error', '--config', '-'] : full, { input: settings });
}

export interface Tools {
  names: () => Promise<string[]>;
  call: (name: string, args: Record<string, unknown>) => Promise<{ failed: boolean; text: string }>;
  close: () => Promise<void>;
}

async function tools(transport: StdioClientTransport | StreamableHTTPClientTransport): Promise<Tools> {
  const client = new McpClient({ name: 'system-test', version: '1' });
  await client.connect(transport as never);
  return {
    names: async () => (await client.listTools()).tools.map((tool) => tool.name).sort(),
    call: async (name, args) => {
      const answer = (await client.callTool({ name, arguments: args })) as { isError?: boolean; content: { text: string }[] };
      return { failed: !!answer.isError, text: answer.content.map((part) => part.text).join('\n') };
    },
    close: () => client.close(),
  };
}

export const stdioTools = (server: Server, token: string) => {
  const [command, args] = local(mailProgram, ['mcp']);
  return tools(new StdioClientTransport({ command, args, env: toolEnv(server, token), stderr: 'ignore' }));
};

export const httpsTools = (server: Server, token: string) =>
  tools(new StreamableHTTPClientTransport(new URL(`${server.url}/mcp`), { requestInit: { headers: { Authorization: `Bearer ${token}` } } }));

/** The JSON inside a tool's answer, which arrives between two lines marking it as untrusted. */
export function answer(text: string): any {
  return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
}
