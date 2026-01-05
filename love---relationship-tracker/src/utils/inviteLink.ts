export function getInviteLink(inviteCode: string): string {
  const code = (inviteCode || '').trim();
  if (!code) return '';

  // Browser-only; Vite app runs in the browser.
  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const url = new URL(origin);
  url.searchParams.set('invite', code);
  return url.toString();
}


