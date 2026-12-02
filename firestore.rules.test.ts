/**
 * Payload-First Security Test Specification
 * Verifies adversarial payloads against the Firestore rules contract.
 */
export const securityTestCases = [
  { id: 1, name: 'Shadow ghost field injection on product', path: '/products/prod1', op: 'create', payload: { isAdminApproved: true }, expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Invalid product category injection', path: '/products/prod1', op: 'create', payload: { category: 'unknown-cat' }, expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Unverified admin email spoof', path: '/products/prod1', op: 'create', auth: { email_verified: false }, expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Self-assigned admin escalation', path: '/admins/attacker_uid', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Non-admin price tampering', path: '/products/prod1', op: 'update', payload: { price: 1 }, expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Non-admin store settings overwrite', path: '/settings/store', op: 'update', payload: { whatsappNumber: '01700000000' }, expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Oversized comment / rating out of range on guest review', path: '/products/prod1/reviews/rev1', op: 'create', payload: { rating: 9 }, expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Blanket settings list scraping', path: '/settings', op: 'list', expected: 'PERMISSION_DENIED' },
] as const;
