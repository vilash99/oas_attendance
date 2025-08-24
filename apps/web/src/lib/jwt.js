export function decodeJwt(token) {
  try {
    const payload = token.split('.')[1];
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(decodeURIComponent(json));
  } catch {
    return null;
  }
}

export function getTokenExpiry(token) {
  const payload = decodeJwt(token);
  // exp is seconds since epoch
  return payload?.exp ? payload.exp * 1000 : null;
}
