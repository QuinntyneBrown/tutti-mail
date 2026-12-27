// What a list shows: the address bar turned into a question for the server.
export type ViewName = 'inbox' | 'starred' | 'sent' | 'drafts' | 'all' | 'spam' | 'bin' | 'label' | 'search';

export interface View {
  name: ViewName;
  labelId?: string;
  query?: string;
}

export const VIEW_TITLES: Record<ViewName, string> = {
  inbox: 'Inbox',
  starred: 'Starred',
  sent: 'Sent',
  drafts: 'Drafts',
  all: 'All mail',
  spam: 'Spam',
  bin: 'Bin',
  label: 'Label',
  search: 'Results',
};

export type ListMode = 'conversations' | 'messages' | 'drafts';

/** Sent shows who each message went to, so it lists messages. */
export const modeOf = (view: View, conversationView: boolean): ListMode =>
  view.name === 'drafts' ? 'drafts' : view.name === 'sent' || !conversationView ? 'messages' : 'conversations';

export const queryOf = (view: View): { label?: string; q?: string } => {
  if (view.name === 'search') return { q: view.query ?? '' };
  if (view.name === 'label') return { label: view.labelId };
  return view.name === 'all' || view.name === 'drafts' ? {} : { label: view.name };
};

export const viewPath = (view: View): string[] => (view.name === 'label' ? ['/label', view.labelId!] : [`/${view.name}`]);
