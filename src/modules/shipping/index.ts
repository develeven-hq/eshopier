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
export { verifyCourierWebhookRequest } from './domain/webhook-auth';
export {
  getCourierAdapter,
  type ConsignmentRequest,
  type ConsignmentResult,
  type CourierAdapter,
} from './infrastructure/adapters/courier-adapters';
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
