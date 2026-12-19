import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Static verification suite for BI Book's Firestore security rules against
 * the Dirty Dozen invariants documented in security_spec.md and firebase-blueprint.json.
 */
const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');

test('firestore.rules and firebase-blueprint.json exist and stay synchronized', () => {
  assert.equal(fs.existsSync(rulesPath), true, 'firestore.rules must exist');
  assert.equal(fs.existsSync(blueprintPath), true, 'firebase-blueprint.json must exist');

  const rules = fs.readFileSync(rulesPath, 'utf8');
  const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8')) as {
    firestore: Record<string, unknown>;
  };

  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);

  // Every collection declared in firebase-blueprint.json must have a matching rule block
  const expectedMatches = [
    'match /users/{userId}',
    'match /wishlist/{bookId}',
    'match /admins/{userId}',
    'match /categories/{categoryId}',
    'match /contactNumbers/{numberId}',
    'match /siteSettings/{settingId}',
    'match /books/{bookId}',
    'match /reviews/{reviewId}',
    'match /orders/{orderId}',
    'match /contactMessages/{messageId}',
  ];
  assert.equal(Object.keys(blueprint.firestore).length, expectedMatches.length);
  for (const matcher of expectedMatches) {
    assert.ok(rules.includes(matcher), `Missing match block: ${matcher}`);
  }
});

test('Dirty Dozen and Admin RBAC security gates are enforced across all collections', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');

  // 1. Admin RBAC checks /admins/{uid} and both verified authorized admin emails
  assert.ok(rules.includes('exists(/databases/$(database)/documents/admins/$(request.auth.uid))'));
  assert.ok(rules.includes("'samratchowdhury070@gmail.com'"));
  assert.ok(rules.includes("'bibookpresspublication@gmail.com'"));
  assert.ok(rules.includes('request.auth.token.email_verified == true'));

  // 2. Identity & ownership checks
  assert.ok(rules.includes('incoming().userId == request.auth.uid'));
  assert.ok(rules.includes('data.updatedBy == request.auth.uid'));

  // 3. Shadow field prevention via hasAll + hasOnly
  assert.ok(rules.includes('data.keys().hasAll('));
  assert.ok(rules.includes('data.keys().hasOnly('));

  // 4. System-only field verifiedPurchase blocked on create
  assert.ok(rules.includes('incoming().verifiedPurchase == false'));

  // 5-6. PII isolation & query-enforced list rules (no blanket isSignedIn list on orders/contacts)
  assert.ok(rules.includes('allow list: if isSignedIn() && resource.data.userId == request.auth.uid;'));

  // 7. Master Gate exists() check on wishlist subcollection
  assert.ok(rules.includes('exists(/databases/$(database)/documents/users/$(userId))'));

  // 8. ID Poisoning guard
  assert.ok(rules.includes("id.matches('^[a-zA-Z0-9_\\\\-]+$')"));

  // 9. Strict server timestamps
  assert.ok(rules.includes('incoming().createdAt == request.time'));
  assert.ok(rules.includes('incoming().updatedAt == request.time'));

  // 10. Immutable createdAt on update
  assert.ok(rules.includes('incoming().createdAt == existing().createdAt'));

  // 11. Terminal state lock on orders (only confirmed -> cancelled permitted for regular user)
  assert.ok(rules.includes("existing().status == 'confirmed'"));
  assert.ok(rules.includes("incoming().status == 'cancelled'"));

  // 12. Strict length bounds, array guards, and rating bounds
  assert.ok(rules.includes('isValidString(data.comment, 8, 1000)'));
  assert.ok(rules.includes('data.fullDescription.size() >= 1 && data.fullDescription.size() <= 12'));
  assert.ok(rules.includes('data.chapters.size() <= 20'));
  assert.ok(rules.includes('data.galleryImages.size() <= 2'));
  assert.ok(rules.includes('isValidBookPhoto(data.coverImage)'));
  assert.ok(rules.includes('data.rating >= 1 && data.rating <= 5'));
});
