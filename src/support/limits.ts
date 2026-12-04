/** Size limits on an "Ask Milo" request, checked by the app and again by the server. */
export const LIMITS = { messages: 20, chars: 2000, context: 12000 } as const;
