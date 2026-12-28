export const RESERVATION_TTL_MINUTES = 15;

export function computeReservationExpiry(
  now: Date = new Date(),
  ttlMinutes: number = RESERVATION_TTL_MINUTES,
): Date {
  return new Date(now.getTime() + ttlMinutes * 60_000);
}
