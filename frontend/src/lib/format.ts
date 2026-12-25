export function money(amount: string | number, currency: string) {
  const value = Number(amount);
  const digits = Number.isInteger(value) ? 0 : 2;
  const formatted = new Intl.NumberFormat('en', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
  return `${formatted} ${currency}`;
}

export function plural(count: number, word: string, many = `${word}s`) {
  return `${count} ${count === 1 ? word : many}`;
}

export function freeTime(minutes: number) {
  const value = Math.floor(minutes / 60);
  if (value > 0) return `${plural(value, 'free hour')} this week`;
  return minutes > 0 ? 'Under an hour free this week' : 'No free time this week';
}

export const fullName = (person: { firstName: string; lastName: string }) =>
  `${person.firstName} ${person.lastName}`;

export const firstWord = (text: string) => text.split(' ')[0] ?? text;
