// What the app does differently on Android: Google Play purchases, wording and the Back button.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code = fs.readFileSync(new URL('../app/cozy.js', import.meta.url), 'utf8');
const ID = 'cozy.unlock';

function open({ platform = 'android', game = null, purchases = [], buy = async () => {} } = {}) {
  const saved = {};
  const IAP = {
    getProducts: async () => ({ products: [{ priceString: '$3.99' }] }),
    getPurchases: async () => ({ purchases }),
    purchaseProduct: buy, restorePurchases: async () => {}, addListener() {},
  };
  const w = {
    COZY_GAME: game, COZY_CONFIG: { freeLevels: 20, games: [{ id: 'pour' }], productId: ID },
    Capacitor: { isNativePlatform: () => true, getPlatform: () => platform, Plugins: { NativePurchases: IAP } },
    localStorage: { getItem: (k) => (k in saved ? saved[k] : null), setItem: (k, v) => { saved[k] = String(v); } },
    navigator: {}, document: { addEventListener() {} }, location: { search: '', href: '' }, URLSearchParams, setTimeout: () => {},
  };
  w.window = w;
  vm.runInNewContext(code, w);
  return w;
}
const bought = (purchaseState) => [{ productIdentifier: ID, purchaseState }];

test('Android: a paid purchase unlocks, one still waiting for payment does not', async () => {
  const paid = open({ purchases: bought('1') });
  await paid.Cozy.store.load();
  assert.equal(paid.Cozy.isUnlocked(), true);
  const waiting = open({ purchases: bought('2') });
  await waiting.Cozy.store.load();
  assert.equal(waiting.Cozy.isUnlocked(), false);
  assert.equal(await waiting.Cozy.store.restore(), false);
});

test('Android: buying with payment still to come says so, and stays locked', async () => {
  const a = open({ purchases: bought('2'), buy: async () => { throw Object.assign(new Error('Purchase is pending'), { code: 'PURCHASE_PENDING' }); } });
  await assert.rejects(a.Cozy.store.purchase(), (e) => e.pending === true);
  assert.equal(a.Cozy.isUnlocked(), false);
});

test('Android: backing out of the purchase is not an error', async () => {
  const a = open({ buy: async () => { throw Object.assign(new Error('Purchase is not purchased'), { code: 'USER_CANCELED' }); } });
  assert.equal(await a.Cozy.store.purchase(), false);
  assert.equal(a.Cozy.isUnlocked(), false);
});

test('iPhone: a purchase still unlocks with no Android state on it, and a refund locks again', async () => {
  const a = open({ platform: 'ios', purchases: [{ productIdentifier: ID }] });
  await a.Cozy.store.load();
  assert.equal(a.Cozy.isUnlocked(), true);
  const refunded = open({ platform: 'ios', purchases: [{ productIdentifier: ID, revocationDate: '2026-12-24' }] });
  await refunded.Cozy.store.load();
  assert.equal(refunded.Cozy.isUnlocked(), false);
});

test('each app names its own shop', () => {
  assert.equal(open().Cozy.shop.name, 'Google Play');
  assert.equal(open({ platform: 'ios' }).Cozy.shop.name, 'the App Store');
});

test('Back goes home from a game, and leaves the app when there is nothing to go back to', () => {
  const g = open({ game: 'pour' });
  assert.equal(g.Cozy.back(), true);
  assert.equal(g.location.href, '../../index.html');
  assert.equal(open().Cozy.back(), false);
});
