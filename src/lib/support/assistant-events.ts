export const OPEN_ASSISTANT_EVENT = 'brielle:open-assistant';

export interface OpenAssistantDetail {
  mode?: 'customer' | 'admin';
}

export function openBrielleAssistant(detail?: OpenAssistantDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<OpenAssistantDetail>(OPEN_ASSISTANT_EVENT, { detail }));
}
