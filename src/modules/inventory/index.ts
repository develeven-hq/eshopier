export {
  consumeOrderReservations,
  releaseOrderReservations,
  reserveStockForOrder,
  sweepExpiredReservations,
} from './application/inventory-service';
export {
  computeReservationExpiry,
  RESERVATION_TTL_MINUTES,
} from './domain/reservation-rules';
export type { SweepReservationsResult } from './infrastructure/inventory-repository';
export { reserveItemSchema, type ReserveItemInput } from './schemas';
