export function badRequest(message) {
  return Object.assign(new Error(message), { status: 400 });
}

export function validId(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 200 || value.includes('/') || value === '.' || value === '..') {
    throw badRequest('A valid place ID is required.');
  }
  return value;
}

export function text(value, label, max, optional = false) {
  if (optional && value === undefined) return '';
  if (typeof value !== 'string' || (!optional && !value.trim()) || value.trim().length > max) {
    throw badRequest(`${label} must be ${optional ? 'at most' : 'between 1 and'} ${max} characters.`);
  }
  return value.trim();
}
