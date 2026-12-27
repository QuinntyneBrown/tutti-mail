import { inject, Injectable } from '@angular/core';
import { Connection } from './connection';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    detail: string,
    readonly addresses: string[] = [],
  ) {
    super(detail);
  }
}

export type Query = Record<string, string | number | null | undefined>;

export const withQuery = (url: string, query: Query = {}): string => {
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) if (value !== undefined && value !== null && value !== '') search.set(name, String(value));
  return search.size ? `${url}?${search}` : url;
};

/** A thin client over fetch: the session cookie goes by itself, unsafe methods carry the CSRF token. */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly connection = inject(Connection);
  csrf = '';
  /** Called when the server no longer knows the session. */
  onSignedOut: () => void = () => {};

  get<T>(url: string, query?: Query): Promise<T> {
    return this.send<T>('GET', withQuery(`/api/v1${url}`, query));
  }

  post<T>(url: string, body?: unknown, headers?: Record<string, string>): Promise<T> {
    return this.send<T>('POST', `/api/v1${url}`, body, headers);
  }

  put<T>(url: string, body: unknown): Promise<T> {
    return this.send<T>('PUT', `/api/v1${url}`, body);
  }

  patch<T>(url: string, body: unknown): Promise<T> {
    return this.send<T>('PATCH', `/api/v1${url}`, body);
  }

  delete<T = void>(url: string): Promise<T> {
    return this.send<T>('DELETE', `/api/v1${url}`);
  }

  /** Uploads with progress, which fetch cannot report. */
  upload<T>(file: File, inline: boolean, progress: (fraction: number) => void): { done: Promise<T>; cancel: () => void } {
    const request = new XMLHttpRequest();
    const done = new Promise<T>((resolve, reject) => {
      const form = new FormData();
      form.set('file', file);
      if (inline) form.set('inline', 'true');
      request.open('POST', '/api/v1/attachments');
      request.setRequestHeader('X-CSRF-Token', this.csrf);
      request.upload.onprogress = (event) => event.lengthComputable && progress(event.loaded / event.total);
      request.onload = () => {
        const body = parse(request.responseText);
        if (request.status === 201) resolve(body as T);
        else reject(problem(request.status, body));
      };
      request.onerror = () => {
        this.connection.lost();
        reject(unreachable());
      };
      request.onabort = () => reject(new ApiError(0, 'cancelled', 'The upload was stopped.'));
      request.send(form);
    });
    return { done, cancel: () => request.abort() };
  }

  private async send<T>(method: string, url: string, body?: unknown, headers: Record<string, string> = {}): Promise<T> {
    if (method !== 'GET') headers['X-CSRF-Token'] = this.csrf;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    let response: Response;
    let text: string;
    try {
      response = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
      text = await response.text();
    } catch {
      this.connection.lost();
      throw unreachable();
    }
    this.connection.reached();
    const answer = parse(text);
    if (!response.ok) {
      const error = problem(response.status, answer);
      // A wrong password on sign-in is also 401; only a lost session sends the person away.
      if (error.status === 401 && !(method === 'POST' && url.endsWith('/session'))) this.onSignedOut();
      throw error;
    }
    return answer as T;
  }
}

const parse = (text: string): unknown => {
  try {
    return text ? JSON.parse(text) : undefined;
  } catch {
    return undefined;
  }
};

const problem = (status: number, body: unknown): ApiError => {
  const problem = (body ?? {}) as { code?: string; detail?: string; title?: string; addresses?: string[] };
  return new ApiError(status, problem.code ?? 'internal', problem.detail ?? problem.title ?? 'The server answered with an error.', problem.addresses);
};

const unreachable = () => new ApiError(0, 'offline', 'The mail server cannot be reached.');

export const messageOf = (error: unknown): string => (error instanceof Error ? error.message : 'Something went wrong.');
