const types = ['Lower', 'Middle', 'Upper', 'Lower', 'Middle', 'Upper', 'Side lower', 'Side upper'];
export const berthType = seat => types[(seat - 1) % 8];

export function tickets({ passengers, rac = [], waitlisted = [] }) {
  return [
    ...passengers,
    ...rac.map(person => ({ ...person, status: 'RAC' })),
    ...waitlisted.map(person => ({ ...person, status: 'Waitlist' }))
  ];
}

export function matchesTicket(person, input) {
  const terms = input.toLowerCase().match(/[a-z0-9]+/g);
  if (!terms) return false;
  const name = person.name.toLowerCase();
  const compact = terms.join('');
  const location = person.status
    ? [person.status.toLowerCase(), person.number]
    : [person.coach.toLowerCase(), person.seat];
  const words = name.split(/[^a-z0-9]+/).filter(Boolean);
  if (compact === location.join('') || compact === words.map(word => word[0]).join('')) return true;
  const description = person.status ? (person.status === 'Waitlist' ? 'wl waitlisted' : 'rac') : berthType(person.seat).toLowerCase();
  return terms.every(term => /^\d+$/.test(term)
    ? String(location[1]) === term
    : words.some(word => word.includes(term)) || location[0] === term || description.split(' ').includes(term));
}
