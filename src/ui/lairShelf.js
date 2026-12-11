import { english, named } from '../i18n/i18n.js';
import { itemsForSlot, lairOf, itemInSlot } from '../core/lair.js';
import { canAfford } from '../core/wallet.js';
import { slots } from '../data/furniture.js';
import { art } from './art.js';
import { slotName } from './slotNames.js';
import { themedIcon } from './themedIcon.js';

// What each state of a piece says to assistive tech: what a tap does and what it costs.
const labelFor = (state, item, t) => {
  const params = { name: named(t, `furniture.${item.id}`, item.name), price: item.price };
  if (state === 'placed') return t('lair.placed', params);
  if (state === 'owned') return t('lair.place', params);
  if (state === 'affordable') return t('lair.buy', params);
  return t('lair.locked', params);
};

const priceTag = (item, theme) => {
  const price = document.createElement('span');
  price.className = 'food-price';
  const coin = document.createElement('span');
  coin.className = 'price-coin';
  coin.appendChild(themedIcon(theme, 'coin'));
  price.append(coin, ` ${item.price}`);
  return price;
};

const button = (label, action, cls, handler) => {
  const b = document.createElement('button');
  b.className = `big-btn ${cls}`.trim();
  b.dataset.action = action;
  b.textContent = label;
  b.addEventListener('click', handler);
  return b;
};

// A piece not yet owned is first shown bigger, with its price and a Buy button, so a child
// sees what she is getting before the coins go. Buy is off when the purse is short, and says
// by how much. Same card as the other confirm dialogs.
const showPreview = (shelf, item, affordable, coins, theme, onBuy, t) => {
  shelf.querySelector('.shelf-preview')?.remove();
  const itemName = named(t, `furniture.${item.id}`, item.name);
  const overlay = document.createElement('div');
  overlay.className = 'level-up-overlay confirm-overlay shelf-preview';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', itemName);
  const card = document.createElement('div');
  card.className = 'unlock-card';
  const big = document.createElement('div');
  big.className = 'preview-art';
  big.appendChild(art(theme?.furniture?.[item.id] ?? item.fallback, itemName, item.fallback));
  const title = document.createElement('p');
  title.className = 'unlock-title';
  title.textContent = itemName;
  const close = () => overlay.remove();
  const buy = button(t('lair.previewBuy'), 'confirm-buy', '', () => { close(); onBuy(item); });
  buy.disabled = !affordable;
  card.append(big, title, priceTag(item, theme));
  if (!affordable) {
    const short = document.createElement('p');
    short.className = 'preview-short';
    short.textContent = t('lair.previewShort', { count: item.price - coins });
    card.appendChild(short);
  }
  card.append(buy, button(t('lair.previewClose'), 'close-preview', 'secondary', close));
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  overlay.appendChild(card);
  shelf.appendChild(overlay);
};

const cellFor = (item, state, theme, { onBuy, onPlace, onPreview }, t) => {
  const cell = document.createElement('button');
  cell.className = 'food-card shelf-item' + (state === 'locked' ? ' dimmed' : '');
  cell.dataset.shelfItem = item.id;
  cell.dataset.state = state;
  cell.setAttribute('aria-label', labelFor(state, item, t));

  const icon = document.createElement('span');
  icon.className = 'food-icon';
  const itemName = named(t, `furniture.${item.id}`, item.name);
  icon.appendChild(art(theme?.furniture?.[item.id] ?? item.fallback, itemName, item.fallback));
  const name = document.createElement('span');
  name.className = 'food-name';
  name.textContent = itemName;
  cell.append(icon, name);

  // Owned pieces carry no price: she already paid, and a price would read as a charge.
  if (state === 'placed' || state === 'owned') {
    const tag = document.createElement('span');
    tag.className = 'food-owned';
    tag.textContent = state === 'placed' ? t('lair.inRoom') : t('common.yours');
    cell.appendChild(tag);
  } else {
    cell.appendChild(priceTag(item, theme));
  }

  // Each branch is exclusive and guarded by state: the core throws on buying what is
  // owned or placing what is not, so a tap must never reach the wrong one. A piece not
  // owned opens its preview; only Buy in there (enabled when affordable) calls onBuy.
  cell.addEventListener('click', () => {
    if (state === 'owned') onPlace(item);
    else if (state === 'affordable' || state === 'locked') onPreview(item, state === 'affordable');
  });
  return cell;
};

// The whole catalogue under the room, one row per slot. Pure presentation: ownership and
// the purse are read from `state`, and the two callbacks are the only way anything changes.
export const renderLairShelf = ({ state, furniture, theme, onBuy, onPlace, t = english }) => {
  const shelf = document.createElement('div');
  shelf.className = 'lair-shelf';
  const lair = lairOf(state, state.dragonId);
  const onPreview = (item, affordable) => showPreview(shelf, item, affordable, state.coins, theme, onBuy, t);

  for (const slot of slots) {
    const row = document.createElement('div');
    row.className = 'shelf-row';
    row.dataset.shelfSlot = slot;

    const label = document.createElement('span');
    label.className = 'shelf-label';
    label.textContent = slotName(slot, t);
    row.appendChild(label);

    const placed = itemInSlot(lair, furniture, slot);
    for (const item of itemsForSlot(furniture, slot)) {
      let cellState;
      if (placed?.id === item.id) cellState = 'placed';
      else if (lair.owned.includes(item.id)) cellState = 'owned';
      else cellState = canAfford(state.coins, item.price) ? 'affordable' : 'locked';
      row.appendChild(cellFor(item, cellState, theme, { onBuy, onPlace, onPreview }, t));
    }
    shelf.appendChild(row);
  }
  return shelf;
};
