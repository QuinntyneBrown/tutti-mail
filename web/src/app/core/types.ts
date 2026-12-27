// The shapes of docs/api/openapi.yaml that the web app uses.
export interface Address {
  address: string;
  name?: string | null;
}

export interface Settings {
  theme: 'system' | 'light' | 'dark';
  density: 'comfortable' | 'compact';
  conversationView: boolean;
  keyboardShortcuts: boolean;
  notifications: boolean;
  undoSendSeconds: number;
  timeZone: string;
}

export interface Account {
  id: string;
  address: string;
  displayName: string;
  role: 'owner' | 'member';
  disabled: boolean;
  signature: string;
  settings: Settings;
}

export interface Session {
  account: Account;
  csrfToken: string;
  expiresAt: string;
}

export interface SetupStatus {
  initialized: boolean;
  canSetUp: boolean;
  canSignInLocally?: boolean;
  domain: string;
  computerName: string;
  url?: string;
  smtpPort?: number;
  certificateSha256?: string | null;
}

export interface SessionInfo {
  id: string;
  current: boolean;
  userAgent?: string | null;
  createdAt: string;
  lastSeenAt: string;
}

export type Scope = 'mail.read' | 'mail.send' | 'mail.modify';

export interface AppToken {
  id: string;
  name: string;
  scopes: Scope[];
  createdAt: string;
  lastUsedAt?: string | null;
}

export interface AuditEntry {
  at: string;
  action: string;
  accountAddress?: string | null;
  remoteAddress?: string | null;
  detail?: string | null;
}

export interface Attachment {
  id: string;
  name: string;
  contentType: string;
  size: number;
  inline: boolean;
  contentId?: string | null;
}

export interface MessageSummary {
  id: string;
  conversationId: string;
  from: Address;
  to: Address[];
  subject: string;
  snippet: string;
  date: string;
  read: boolean;
  labels: string[];
  hasAttachments: boolean;
  sentByApp?: string | null;
}

export interface Message extends MessageSummary {
  cc: Address[];
  bcc: Address[];
  text: string;
  hasHtml: boolean;
  blockedRemoteContent?: boolean;
  attachments: Attachment[];
  messageId?: string | null;
}

export interface ConversationSummary {
  id: string;
  subject: string;
  snippet: string;
  participants: Address[];
  date: string;
  messageCount: number;
  unreadCount: number;
  labels: string[];
  hasAttachments: boolean;
  sentByApp?: string | null;
}

export interface Conversation {
  id: string;
  subject: string;
  messages: Message[];
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
  total?: number;
}

export const LABEL_COLOURS = ['grey', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink'] as const;
export type LabelColour = (typeof LABEL_COLOURS)[number];

export interface Label {
  id: string;
  name: string;
  system: boolean;
  colour?: LabelColour | null;
  unreadCount: number;
  totalCount: number;
}

export interface DraftContent {
  to?: string[] | null;
  cc?: string[] | null;
  bcc?: string[] | null;
  subject?: string | null;
  text?: string | null;
  html?: string | null;
  attachmentIds?: string[] | null;
  replyToMessageId?: string | null;
}

export interface Draft {
  id: string;
  revision: number;
  content: DraftContent;
  attachments: Attachment[];
  conversationId?: string | null;
  updatedAt: string;
}

export interface Submission {
  id: string;
  state: 'pending' | 'delivered' | 'cancelled' | 'failed';
  sendAt: string;
  messageId?: string | null;
  draftId?: string | null;
  error?: string | null;
}

export interface ActionRequest {
  action: Action;
  messageIds?: string[];
  conversationIds?: string[];
  labelId?: string;
}

export type Action =
  | 'archive'
  | 'moveToInbox'
  | 'bin'
  | 'restore'
  | 'deleteForever'
  | 'markRead'
  | 'markUnread'
  | 'star'
  | 'unstar'
  | 'spam'
  | 'notSpam'
  | 'addLabel'
  | 'removeLabel';

export interface Suggestion {
  query: string;
  kind: 'person' | 'label' | 'operator' | 'subject';
  label?: string | null;
}
