/**
 * Vercel function for "Ask Milo": POST /api/assist.
 * Set ANTHROPIC_API_KEY in the Vercel project's environment variables.
 * Without it the route answers 503 and the app uses its built-in help guide.
 */
import { handleAssist } from '../src/support/assistCore.js';

export const config = { maxDuration: 60 };

export function POST(request: Request): Promise<Response> {
  return handleAssist(request);
}
