export {
  advanceShipmentTracking,
  dispatchOrderShipment,
  getPublicOrderTracking,
  ingestCourierWebhook,
  listOrderShipments,
} from './application/shipping-service';
export {
  assertShipmentTransition,
  canTransitionShipment,
  normalizeCourierStatus,
} from './domain/shipment-state-machine';
export type {
  PublicOrderTrackingView,
  ShipmentEventView,
  ShipmentView,
} from './infrastructure/shipping-repository';
export {
  advanceShipmentSchema,
  courierProviderSchema,
  courierWebhookSchema,
  createShipmentSchema,
  shipmentStatusSchema,
  type CourierProviderId,
  type ShipmentStatus,
} from './schemas';
