// refitCatalog: between dawns, spend auction earnings refitting your fish
// cart — rain tires for wet stone, a wading exhaust for the awash causeway,
// a light frame for acceleration, an insulated box for the catch.
export const refitCatalog = {
  items: [
    { id: 'rainTires', name: 'RAIN TIRES', price: 90, blurb: 'grip + wear on wet stone, awash causeway faster' },
    { id: 'wadingExhaust', name: 'WADING EXHAUST', price: 80, blurb: 'awash causeway: less stall risk, more speed' },
    { id: 'lightFrame', name: 'LIGHT FRAME', price: 110, blurb: '+8% acceleration, quicker drift charge' },
    { id: 'insulatedBox', name: 'INSULATED BOX', price: 70, blurb: 'catch freshness drains half as fast' },
  ],
  byId(id) { return this.items.find((i) => i.id === id) || null; },
  // wallet: { coins, owned: {refitId: true} } — returns a result, never overdraws.
  buy(wallet, id) {
    const item = this.byId(id);
    if (!item) return { ok: false, reason: 'unknown refit' };
    if (wallet.owned[id]) return { ok: false, reason: 'already fitted' };
    if (wallet.coins < item.price) return { ok: false, reason: 'not enough coins' };
    wallet.coins -= item.price;
    wallet.owned[id] = true;
    return { ok: true, item, coinsLeft: wallet.coins };
  },
  effects(owned = {}) {
    return {
      accelerationFactor: owned.lightFrame ? 1.08 : 1.0,
      freshnessDrainFactor: owned.insulatedBox ? 0.5 : 1.0,
      wetGripBonus: owned.rainTires ? 0.18 : 0,
      stallRiskFactor: owned.wadingExhaust ? 0.25 : 1.0,
    };
  },
};
