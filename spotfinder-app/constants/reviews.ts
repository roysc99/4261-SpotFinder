export const REVIEW_CATEGORIES = [
  { key: 'seating', label: 'Seating', hint: 'How easy was it to find a seat?', low: 'Hard to find', high: 'Plenty of seats' },
  { key: 'outlets', label: 'Outlet availability', hint: 'Could you find somewhere to charge?', low: 'Very few outlets', high: 'Easy to plug in' },
  { key: 'wifi', label: 'Wi-Fi', hint: 'How well did the connection work?', low: 'Unreliable', high: 'Fast and reliable' },
  { key: 'quietness', label: 'Quietness', hint: 'How quiet was the space?', low: 'Very noisy', high: 'Very quiet' },
] as const;
