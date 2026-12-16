export function isLocalMachine(): boolean {
  if (typeof window === 'undefined') return false;
  const h = window.location.hostname;
  return h === 'localhost' || h === '127.0.0.1';
}

export function getClassHubUrl(): string {
  // Served directly on the same origin when running via local server or Vite dev proxy
  return '/class.html';
}

export function getAdminHubUrl(): string {
  return '/admin.html';
}
