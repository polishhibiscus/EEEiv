/**
 * Computes the live trip phase for Industrial Visit 2026 EEE (22 Jan – 04 Feb 2027).
 * Supports an optional previewDayIndex so coordinators can test any day of the trip.
 */

import { legsById } from '../data/tripData.js';

const departure = legsById.himsagar.dep;
const arrival = legsById.millennium.arr;
const TRIP_START = new Date(`${departure.isoDate}T${departure.time}:00+05:30`);
const TRIP_END = new Date(`${arrival.isoDate}T${arrival.time}:00+05:30`);

export function getTripStatus(days, now = new Date(), previewDayIndex = null) {
  if (previewDayIndex !== null && days[previewDayIndex]) {
    return { phase: 'live', dayIndex: previewDayIndex, day: days[previewDayIndex], label: `Day ${days[previewDayIndex].day} · Live Preview` };
  }

  if (now < TRIP_START) {
    const diffDays = Math.ceil((TRIP_START - now) / (1000 * 60 * 60 * 24));
    return {
      phase: 'countdown',
      daysLeft: diffDays,
      dayIndex: 0,
      day: days[0],
      label: `T-${diffDays} days to Kottayam Departure`,
    };
  }

  if (now > TRIP_END) {
    return {
      phase: 'completed',
      dayIndex: days.length - 1,
      day: days[days.length - 1],
      label: 'Industrial Visit 2026 · Completed',
    };
  }

  const elapsed = Math.floor((now - new Date('2027-01-22T00:00:00+05:30')) / (1000 * 60 * 60 * 24));
  const idx = Math.max(0, Math.min(days.length - 1, elapsed));
  return {
    phase: 'live',
    dayIndex: idx,
    day: days[idx],
    label: `Live · Day ${days[idx].day} (${days[idx].date})`,
  };
}
