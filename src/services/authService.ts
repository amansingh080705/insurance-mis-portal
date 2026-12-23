export interface AuthenticatedUser {
  id: number;
  fullName: string;
  email: string;
}

interface AuthResponse {
  user: AuthenticatedUser | null;
  error?: string;
}

async function request(path: string, body?: Record<string, string>): Promise<AuthResponse> {
  const response = await fetch(path, {
    method: body ? 'POST' : 'GET',
    credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  let result: AuthResponse;
  try {
    result = (await response.json()) as AuthResponse;
  } catch {
    throw new Error('Authentication service is unavailable. Run the portal with its Node.js server enabled.');
  }
  if (!response.ok) throw new Error(result.error || 'Authentication could not be completed.');
  return result;
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const result = await request('/api/auth/session');
  return result.user;
}

export async function signIn(email: string, password: string): Promise<AuthenticatedUser> {
  const result = await request('/api/auth/login', { email, password });
  if (!result.user) throw new Error('The server did not return an authenticated user.');
  return result.user;
}

export async function registerAccount(
  fullName: string,
  email: string,
  password: string,
  confirmPassword: string
): Promise<AuthenticatedUser> {
  const result = await request('/api/auth/register', { fullName, email, password, confirmPassword });
  if (!result.user) throw new Error('The server did not return an authenticated user.');
  return result.user;
}

export async function signOut(): Promise<void> {
  await request('/api/auth/logout', {});
}
