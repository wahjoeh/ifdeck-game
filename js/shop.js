'use strict';
/* ============================================================
   SHOP: buy Perks (joker-like modifiers) and Lenses (level up a
   conditional type), reroll, sell, then deal the next timeline
   ============================================================ */
const LENS_PRICE = 3;
function perkRelevant(p) {
  if (p.hand !== undefined && !R.types.includes(p.hand)) return false;
  if (p.needs === 'unless' && !R.hasUnless) return false;
  if (p.needs === 'inv' && !R.hasInv) return false;
  return true;
}
function rollShop() {
  const owned = new Set(R.perks.map((p) => p.id));
  // rare perks only show up half of the time
  const pool = PERKS.filter((p) => !owned.has(p.id) && perkRelevant(p) && (p.rar !== 'r' || Math.random() < 0.5));
  const weighted = shuffle(pool);
  R.shop = {
    perks: weighted.slice(0, 3).map((p) => ({ p, sold: false })),
    lenses: shuffle(R.types).slice(0, 2).map((k) => ({ k, sold: false })),
  };
}
function openShop() {
  Music.setMood('shop');
  R.rerollCost = 2;
  rollShop();
  UI.banner('The Shop', 'Spend your coins', 'Perks · Lenses · Reroll', '#3ddc97');
  renderShop();
}
function renderShop() {
  const S = R.shop, full = R.perks.length >= PERK_SLOTS;
  const nextLabel = R.mode === 'endless' ? `Next: Ante ${R.ante + 1} ›` : (R.flow[R.stage + 1] && R.flow[R.stage + 1].kind === 'boss' ? `Face the boss ${BOSSES[R.world.boss].icon} ›` : 'Next timeline ›');
  $('#stage').innerHTML = `<div class="shop"><div class="shop-head"><h2>🛒 SHOP</h2><div class="rift-coins">$<b id="sh-coins">${R.coins}</b></div></div>
    <p class="tr" style="display:block">Perk = kartu bonus yang aktif setiap giliran. Lens = menaikkan level satu tipe kalimat (+${LEVEL_UP.chips} chips, +${LEVEL_UP.mult} mult).</p>
    <div class="shop-sec"><h3>Perks <small>${R.perks.length}/${PERK_SLOTS} slots${full ? ' — full: sell one first' : ''}</small></h3>
      <div class="shop-row">${S.perks.map((it, i) => it.sold ? '<div class="sh-item sold">SOLD</div>' : `
        <div class="sh-item perk-card r-${it.p.rar}"><div class="pc-ic">${it.p.icon}</div><b>${esc(it.p.name)}</b><small class="rar" style="color:${RARITY[it.p.rar].color}">${RARITY[it.p.rar].name}</small>
          <p>${esc(it.p.d)}</p><p class="tr">${esc(it.p.dId)}</p>
          <button class="btn gold sm" data-buy="${i}" ${R.coins < it.p.price || full ? 'disabled' : ''}>Buy $${it.p.price}</button></div>`).join('') || '<p class="small">No more perks for this world.</p>'}</div></div>
    <div class="shop-sec"><h3>Lenses <small>level up a hand type</small></h3>
      <div class="shop-row">${S.lenses.map((it, i) => { const H = HANDS[it.k], lv = R.levels[it.k]; return it.sold ? '<div class="sh-item sold">SOLD</div>' : `
        <div class="sh-item lens" style="--hc:${H.color}"><div class="pc-ic">🔭</div><b>${H.icon} ${H.name}</b><small>${H.label} · Lv ${lv} → ${lv + 1}</small>
          <code>${esc(H.f)}</code><p class="ex-s">“${esc(H.ex)}”</p>
          <button class="btn gold sm" data-lens="${i}" ${R.coins < LENS_PRICE ? 'disabled' : ''}>Buy $${LENS_PRICE}</button></div>`; }).join('')}</div></div>
    <div class="row-btns center"><button class="btn red" id="sh-roll" ${R.coins < R.rerollCost ? 'disabled' : ''}>🎲 Reroll $${R.rerollCost}</button><button class="btn play big" id="sh-next">${nextLabel}</button></div></div>`;
  $$('[data-buy]').forEach((b) => b.onclick = () => {
    const it = S.perks[+b.dataset.buy]; if (!it || it.sold || R.coins < it.p.price || R.perks.length >= PERK_SLOTS) return;
    R.coins -= it.p.price; R.perks.push(it.p); it.sold = true;
    Sound.play('buy'); UI.float(it.p.icon + ' ' + it.p.name, b, 'coin');
    if (R.perks.length >= 4) award('perks');
    afterBuy();
  });
  $$('[data-lens]').forEach((b) => b.onclick = () => {
    const it = S.lenses[+b.dataset.lens]; if (!it || it.sold || R.coins < LENS_PRICE) return;
    R.coins -= LENS_PRICE; R.levels[it.k]++; it.sold = true;
    Sound.play('level'); UI.float(`${HANDS[it.k].name} Lv ${R.levels[it.k]}!`, b, 'mult');
    afterBuy();
  });
  $('#sh-roll').onclick = () => {
    if (R.coins < R.rerollCost) return;
    R.coins -= R.rerollCost; R.rerollCost++; rollShop(); Sound.play('flip'); afterBuy();
  };
  $('#sh-next').onclick = nextStage;
}
function afterBuy() { setCounter('sd-coins', '$' + R.coins); renderPerks(); renderShop(); }
