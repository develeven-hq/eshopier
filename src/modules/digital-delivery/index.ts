export {
  authorizeAndReadDownload,
  claimGuestEntitlementsForUser,
  listOrderDigitalEntitlements,
  listUserDigitalEntitlements,
  provisionOrderDigitalEntitlements,
  revokeOrderEntitlements,
} from './application/digital-service';
export {
  evaluateDownloadEligibility,
  generateLicenseKey,
  type DownloadEligibility,
  type EntitlementCheckInput,
} from './domain/entitlement-rules';
export type { DigitalEntitlementView } from './infrastructure/digital-repository';
export { entitlementStatusSchema, type EntitlementStatus } from './schemas';
