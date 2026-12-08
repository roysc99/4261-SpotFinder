

export function accountError(error: unknown) {
  const code = (error as { code?: string })?.code;
  const messages: Record<string, string> = {
    'auth/invalid-credential': 'Email or password is incorrect.',
    'auth/wrong-password': 'Email or password is incorrect.',
    'auth/user-not-found': 'Email or password is incorrect.',
    'auth/email-already-in-use': 'An account with this email already exists. Try signing in.',
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/weak-password': 'Choose a stronger password with at least 8 characters.',
    'auth/password-does-not-meet-requirements': 'This password does not meet the account password policy. Try a longer password with uppercase, lowercase, a number, and a symbol.',
    'auth/too-many-requests': 'Too many attempts. Please try again later.',
    'auth/network-request-failed': 'Could not connect. Check your connection and try again.',
    'auth/operation-not-allowed': 'Email/password sign-in needs to be enabled in the Firebase console.',
    'auth/invalid-api-key': 'Check the Firebase configuration in spotfinder-app/.env.',
  };
  return (code && messages[code]) || (error instanceof Error ? error.message : 'Something went wrong. Please try again.');
}
