const ROMAN_CONFIG = {
  lining: {
    "Bonded": 11.00,
    "Blackout Bonded": 11.00,
    "Thermal Lining": 11.00,
    "Standard Ivory": 5.00,
    "Blackout": 7.00,
    "Unlined": 0.00
  },
  postage: 20.00
};

const ROMAN_MAKEUP_GRID = {
  widths: [65, 110, 140, 170, 200, 230, 250],
  drops: [
    { maxDrop: 95, prices: [180, 204, 228, 252, 276, 300, 324] },
    { maxDrop: 125, prices: [192, 216, 240, 264, 288, 312, 336] },
    { maxDrop: 155, prices: [204, 228, 252, 276, 300, 324, 348] },
    { maxDrop: 170, prices: [216, 240, 264, 288, 312, 336, 360] },
    { maxDrop: 200, prices: [228, 252, 276, 300, 324, 348, 372] },
    { maxDrop: 230, prices: [240, 264, 288, 312, 336, 360, 384] },
    { maxDrop: 250, prices: [252, 276, 300, 324, 348, 372, 396] }
  ]
};

function getRomanMakeupCost(width, drop) {
  let widthIndex = ROMAN_MAKEUP_GRID.widths.length - 1;
  for (let i = 0; i < ROMAN_MAKEUP_GRID.widths.length; i++) {
    if (width <= ROMAN_MAKEUP_GRID.widths[i]) {
      widthIndex = i;
      break;
    }
  }

  let dropRow = ROMAN_MAKEUP_GRID.drops[ROMAN_MAKEUP_GRID.drops.length - 1];
  for (let i = 0; i < ROMAN_MAKEUP_GRID.drops.length; i++) {
    if (drop <= ROMAN_MAKEUP_GRID.drops[i].maxDrop) {
      dropRow = ROMAN_MAKEUP_GRID.drops[i];
      break;
    }
  }

  return dropRow.prices[widthIndex];
}

// "Thermal  Lining" / "thermal lining" / "THERMAL-LINING" all resolve to the same key.
function gbiRomanNormalise(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function gbiRomanLookup(table, value) {
  if (value == null) return undefined;
  if (Object.prototype.hasOwnProperty.call(table, value)) return table[value];
  const wanted = gbiRomanNormalise(value);
  for (const key of Object.keys(table)) {
    if (gbiRomanNormalise(key) === wanted) return table[key];
  }
  return undefined;
}

function gbiRomanVariantData() {
  const el = document.getElementById('gbi-variant-data');
  if (!el) return null;
  try {
    return JSON.parse(el.textContent);
  } catch (e) {
    console.warn('[GBI Roman] Could not parse variant data', e);
    return null;
  }
}

function gbiRomanForm() {
  return document.querySelector('product-form form[action*="/cart/add"]')
    || document.querySelector('form[action*="/cart/add"]');
}

function gbiRomanVariantId() {
  const form = gbiRomanForm();
  const input = form && form.querySelector('[name="id"]');
  const value = input && (input.value || input.getAttribute('value'));
  return value ? String(value).trim() : null;
}

// Reads Lining from the SELECTED VARIANT, so it works whether the theme renders
// the option picker as radios, swatches or a dropdown.
function gbiRomanLiningFromVariant() {
  const data = gbiRomanVariantData();
  const variantId = gbiRomanVariantId();
  if (!data || !variantId) return null;

  const values = data.variants ? data.variants[variantId] : null;
  if (!values) return null;

  const names = data.optionNames || [];
  for (let i = 0; i < names.length; i++) {
    if (gbiRomanNormalise(names[i]).indexOf('lining') !== -1) return values[i];
  }
  return null;
}

// Legacy DOM scraping, kept only as a fallback when the variant map is unavailable.
function gbiRomanLiningFromDom() {
  const legends = document.querySelectorAll('fieldset legend');
  for (const legend of legends) {
    if (legend.textContent.trim().includes('Lining')) {
      const checked = legend.parentElement.querySelector('input[type="radio"]:checked');
      if (checked) return checked.value.trim();
    }
  }

  const labels = document.querySelectorAll('label');
  for (const label of labels) {
    if (label.textContent.trim().includes('Lining')) {
      const selectId = label.getAttribute('for');
      const select = selectId ? document.getElementById(selectId) : null;
      if (select && select.value) return select.value.trim();
    }
  }

  return null;
}

function gbiRomanFormatMoney(amount) {
  const data = gbiRomanVariantData() || {};
  const currency = data.currency || 'GBP';
  try {
    return new Intl.NumberFormat(data.locale || 'en-GB', {
      style: 'currency',
      currency: currency
    }).format(amount);
  } catch (e) {
    return currency + ' ' + amount.toFixed(2);
  }
}

// Matching cushion add-on and its filler, offered alongside Roman blinds.
// Same formula as the curtain pages: fabric x multiplier + labour + postage.
function gbiRomanNumberFrom(id, fallback) {
  const el = document.getElementById(id);
  const value = parseFloat(el && el.value);
  return isNaN(value) ? fallback : value;
}

function gbiRomanCushionSelected() {
  const checked = document.querySelector('input[name="properties[Cushion]"]:checked');
  return !!checked && gbiRomanNormalise(checked.value) === 'yes';
}

function gbiRomanCushionPrice(fabricRRP) {
  return (fabricRRP * gbiRomanNumberFrom('gbi-roman-cushion-multiplier', 0.6))
    + gbiRomanNumberFrom('gbi-roman-cushion-labour', 25.00)
    + gbiRomanNumberFrom('gbi-roman-cushion-postage', 10.00);
}

// Matched on the wording, so the option labels can be reworded without
// breaking the pricing.
function gbiRomanFillerRate(value) {
  const key = gbiRomanNormalise(value);
  if (key.indexOf('feather') !== -1) return gbiRomanNumberFrom('gbi-roman-filler-feather', 25.00);
  if (key.indexOf('fibre') !== -1 || key.indexOf('fiber') !== -1) {
    return gbiRomanNumberFrom('gbi-roman-filler-fibre', 13.00);
  }
  return 0;
}

function gbiRomanFillerSelect() {
  return document.querySelector('select[name="properties[Cushion Filler]"]');
}

function gbiRomanSelectedFiller() {
  const select = gbiRomanFillerSelect();
  return select && !select.disabled ? select.value : '';
}

// Write the charge into each filler option, using the rates from the block
// settings so there is only one place to change them.
function gbiRomanLabelFillerOptions() {
  const select = gbiRomanFillerSelect();
  if (!select) return;
  Array.prototype.forEach.call(select.options, function (option) {
    const rate = gbiRomanFillerRate(option.value);
    const base = option.getAttribute('data-gbi-label') || option.textContent.trim();
    option.setAttribute('data-gbi-label', base);
    option.textContent = rate > 0 ? base + ' (+' + gbiRomanFormatMoney(rate) + ')' : base;
  });
}

// Chain colour surcharge. Matched on the wording so the option labels can be
// reworded without breaking the pricing. 0 means every colour costs the same.
function gbiRomanChainColourRate(value) {
  const key = gbiRomanNormalise(value);
  if (key.indexOf('stainless') !== -1) return gbiRomanNumberFrom('gbi-roman-chain-stainless', 0);
  if (key.indexOf('brass') !== -1) return gbiRomanNumberFrom('gbi-roman-chain-brass', 0);
  return 0;
}

function gbiRomanChainColourSelect() {
  return document.querySelector('select[name="properties[Chain Colour]"]');
}

function gbiRomanSelectedChainColour() {
  const select = gbiRomanChainColourSelect();
  return select ? select.value : '';
}

// Write any surcharge into the option labels, so the rates live in one place.
function gbiRomanLabelChainOptions() {
  const select = gbiRomanChainColourSelect();
  if (!select) return;
  Array.prototype.forEach.call(select.options, function (option) {
    const rate = gbiRomanChainColourRate(option.value);
    const base = option.getAttribute('data-gbi-label') || option.textContent.trim();
    option.setAttribute('data-gbi-label', base);
    option.textContent = rate > 0 ? base + ' (+' + gbiRomanFormatMoney(rate) + ')' : base;
  });
}

// Size limits are configured in centimetres; the customer sees them in
// whichever unit they picked. A blank setting means no limit.
function gbiRomanLimit(id) {
  const el = document.getElementById(id);
  if (!el || el.value === '') return null;
  const value = parseFloat(el.value);
  return isNaN(value) || value <= 0 ? null : value;
}

function gbiRomanFromCm(cm, unit) {
  return Math.round((cm / (GBI_ROMAN_UNITS[unit] || 1)) * 100) / 100;
}

function gbiRomanRangeText(minCm, maxCm, unit) {
  const word = gbiRomanUnitWord(unit);
  if (minCm !== null && maxCm !== null) {
    return gbiRomanFromCm(minCm, unit) + ' - ' + gbiRomanFromCm(maxCm, unit) + ' ' + word;
  }
  if (minCm !== null) return 'Minimum ' + gbiRomanFromCm(minCm, unit) + ' ' + word;
  if (maxCm !== null) return 'Maximum ' + gbiRomanFromCm(maxCm, unit) + ' ' + word;
  return '';
}

// Shows the allowed range under each box, in the unit on screen.
function gbiRomanShowSizeHints() {
  const unit = gbiRomanSelectedUnit();
  const ranges = {
    width: gbiRomanRangeText(gbiRomanLimit('gbi-roman-min-width'), gbiRomanLimit('gbi-roman-max-width'), unit),
    drop: gbiRomanRangeText(gbiRomanLimit('gbi-roman-min-drop'), gbiRomanLimit('gbi-roman-max-drop'), unit)
  };
  Array.prototype.forEach.call(document.querySelectorAll('.gbi-size-hint'), function (el) {
    el.textContent = ranges[el.getAttribute('data-gbi-hint')] || '';
  });
}

function gbiRomanSizeError(message) {
  const el = document.getElementById('gbi-roman-size-error');
  if (!el) return;
  el.textContent = message || '';
  el.style.display = message ? 'block' : 'none';
}

function gbiRomanFieldError(name, cmValue, minId, maxId, unit) {
  if (cmValue <= 0) return '';
  const min = gbiRomanLimit(minId);
  const max = gbiRomanLimit(maxId);
  const word = gbiRomanUnitWord(unit);
  if (min !== null && cmValue < min) {
    return name + ' must be at least ' + gbiRomanFromCm(min, unit) + ' ' + word + '.';
  }
  if (max !== null && cmValue > max) {
    return name + ' must be no more than ' + gbiRomanFromCm(max, unit) + ' ' + word + '.';
  }
  return '';
}

// Checks as the customer types, marks the offending box and shows the message
// inline. Returns false when something is out of range.
function gbiRomanValidateSize() {
  const unit = gbiRomanSelectedUnit();
  const widthEl = document.getElementById('gbi-roman-width');
  const dropEl = document.getElementById('gbi-roman-drop');

  const widthCm = gbiRomanToCm(parseFloat(widthEl && widthEl.value) || 0, unit);
  const dropCm = gbiRomanToCm(parseFloat(dropEl && dropEl.value) || 0, unit);

  const widthError = gbiRomanFieldError('Width', widthCm, 'gbi-roman-min-width', 'gbi-roman-max-width', unit);
  const dropError = gbiRomanFieldError('Drop', dropCm, 'gbi-roman-min-drop', 'gbi-roman-max-drop', unit);

  if (widthEl) widthEl.style.borderColor = widthError ? '#c0392b' : '#ccc';
  if (dropEl) dropEl.style.borderColor = dropError ? '#c0392b' : '#ccc';

  const messages = [widthError, dropError].filter(Boolean);
  gbiRomanSizeError(messages.join(' '));
  return messages.length === 0;
}

// Customers can measure in mm, cm or inches. Everything downstream works in
// cm, so convert as early as possible and keep the cart property in cm.
const GBI_ROMAN_UNITS = { mm: 0.1, cm: 1, in: 2.54 };

function gbiRomanSelectedUnit() {
  const checked = document.querySelector('input[name="gbi-unit"]:checked');
  const unit = checked ? checked.value : 'cm';
  return GBI_ROMAN_UNITS[unit] ? unit : 'cm';
}

function gbiRomanToCm(value, unit) {
  return value * (GBI_ROMAN_UNITS[unit] || 1);
}

function gbiRomanUnitWord(unit) {
  return unit === 'in' ? 'inches' : unit;
}

let gbiRomanLastUnit = null;

// Switching unit keeps the measurement the customer already typed.
function gbiRomanOnUnitChange() {
  const next = gbiRomanSelectedUnit();
  const previous = gbiRomanLastUnit || next;
  gbiRomanLastUnit = next;

  if (next !== previous) {
    ['gbi-roman-width', 'gbi-roman-drop'].forEach(function (id) {
      const el = document.getElementById(id);
      const value = parseFloat(el && el.value);
      if (isNaN(value)) return;
      const cm = gbiRomanToCm(value, previous);
      el.value = Math.round((cm / (GBI_ROMAN_UNITS[next] || 1)) * 100) / 100;
    });
  }

  const word = gbiRomanUnitWord(next);
  Array.prototype.forEach.call(document.querySelectorAll('.gbi-unit-label'), function (el) {
    el.textContent = word;
  });

  gbiRomanShowSizeHints();
  gbiRomanValidateSize();

  if (gbiRomanHasCalculated) runRomanCalculation({ silent: true });
}

// The product page shows the line total, so the price follows the quantity box.
// The cart property stays per unit - Shopify multiplies it by the line quantity.
function gbiRomanQuantity() {
  const form = gbiRomanForm();
  // Themes usually render the quantity box outside the <form> and attach it
  // with a form="" attribute, so look there too before falling back.
  let input = form && form.querySelector('[name="quantity"]');
  if (!input && form && form.id) {
    input = document.querySelector('[name="quantity"][form="' + form.id + '"]');
  }
  if (!input) input = document.querySelector('input[name="quantity"]');
  const value = parseInt(input && input.value, 10);
  return isNaN(value) || value < 1 ? 1 : value;
}

let gbiRomanHasCalculated = false;
let gbiRomanLastVariantId = null;

function runRomanCalculation(options) {
  const silent = !!(options && options.silent);

  const widthInput = document.getElementById('gbi-roman-width');
  const dropInput = document.getElementById('gbi-roman-drop');
  const unit = gbiRomanSelectedUnit();
  const width = gbiRomanToCm(parseFloat(widthInput && widthInput.value) || 0, unit);
  const drop = gbiRomanToCm(parseFloat(dropInput && dropInput.value) || 0, unit);

  if (!gbiRomanValidateSize()) {
    resetRomanPrice();
    return;
  }

  if (width <= 0 || drop <= 0) {
    if (!silent) alert('Please enter valid width and drop.');
    resetRomanPrice();
    return;
  }

  const liningName = gbiRomanLiningFromVariant() || gbiRomanLiningFromDom();

  if (!liningName) {
    if (!silent) alert('Please select a Lining variant.');
    resetRomanPrice();
    return;
  }

  const liningCost = gbiRomanLookup(ROMAN_CONFIG.lining, liningName);

  if (liningCost === undefined) {
    console.warn('[GBI Roman] Mapping missing for selected lining:', liningName);
    if (!silent) alert('Pricing is not configured for the selected lining. Please contact us.');
    resetRomanPrice();
    return;
  }

  const fabricRRP = parseFloat(document.getElementById('gbi-roman-meta-metre-cost') && document.getElementById('gbi-roman-meta-metre-cost').value) || 0;
  const verticalRepeat = parseFloat(document.getElementById('gbi-roman-meta-vertical-repeat') && document.getElementById('gbi-roman-meta-vertical-repeat').value) || 0;
  const postageEl = document.getElementById('gbi-roman-fixed-postage');
  const postage = parseFloat(postageEl && postageEl.value) || ROMAN_CONFIG.postage;

  // Roman Blind Fabric Logic
  // Cutoff is now 123cm according to client.
  let fabricRequiredCm = 0;

  if (width <= 123) {
    // 1 width is ok
    fabricRequiredCm = drop + 20;
  } else {
    // 2 widths of fabric pattern matched: (drop + 20) * 2 + vertical repeat
    fabricRequiredCm = ((drop + 20) * 2) + verticalRepeat;
  }

  // Convert to metres and round up to 1 decimal
  const fabricMetres = Math.ceil((fabricRequiredCm / 100) * 10) / 10;

  // Calculate costs
  const totalFabricCost = fabricMetres * fabricRRP;
  const totalLiningCost = fabricMetres * liningCost;

  // Use new Matrix for Make up and Headrail
  const totalMakeupAndHeadrail = getRomanMakeupCost(width, drop);

  const blindPrice = totalFabricCost + totalLiningCost + totalMakeupAndHeadrail + postage;

  const cushionTotal = gbiRomanCushionSelected() ? gbiRomanCushionPrice(fabricRRP) : 0;
  const fillerName = cushionTotal > 0 ? gbiRomanSelectedFiller() : '';
  const fillerCost = gbiRomanFillerRate(fillerName);

  const chainColourName = gbiRomanSelectedChainColour();
  const chainColourCost = gbiRomanChainColourRate(chainColourName);

  const finalPrice = blindPrice + cushionTotal + fillerCost + chainColourCost;

  console.log('[GBI Roman] Breakdown', {
    lining: liningName,
    liningRatePerMetre: liningCost,
    fabricMetres: fabricMetres,
    totalFabricCost: totalFabricCost,
    totalLiningCost: totalLiningCost,
    makeupAndHeadrail: totalMakeupAndHeadrail,
    postage: postage,
    blindPrice: blindPrice,
    cushionTotal: cushionTotal,
    filler: fillerName || null,
    fillerCost: fillerCost,
    chainColour: chainColourName || null,
    chainColourCost: chainColourCost,
    finalPrice: finalPrice
  });

  const quantity = gbiRomanQuantity();

  const priceDisplay = document.getElementById('gbi-roman-display-price');
  if (priceDisplay) {
    priceDisplay.innerText = gbiRomanFormatMoney(finalPrice * quantity);
  }

  const qtyNote = document.getElementById('gbi-roman-qty-note');
  if (qtyNote) {
    qtyNote.innerText = quantity > 1
      ? quantity + ' \u00d7 ' + gbiRomanFormatMoney(finalPrice) + ' each'
      : '';
  }

  const breakdown = document.getElementById('gbi-roman-price-breakdown');
  if (breakdown) {
    breakdown.innerHTML = [
      fabricMetres.toFixed(1) + 'm fabric @ ' + gbiRomanFormatMoney(fabricRRP) + '/m',
      liningName + ' lining @ ' + gbiRomanFormatMoney(liningCost) + '/m',
      'Make up & headrail ' + gbiRomanFormatMoney(totalMakeupAndHeadrail),
      'Delivery ' + gbiRomanFormatMoney(postage)
    ].concat(
      cushionTotal > 0 ? ['Matching cushion ' + gbiRomanFormatMoney(cushionTotal)] : []
    ).concat(
      fillerCost > 0 ? [fillerName + ' ' + gbiRomanFormatMoney(fillerCost)] : []
    ).concat(
      chainColourCost > 0 ? [chainColourName + ' chain ' + gbiRomanFormatMoney(chainColourCost)] : []
    ).join('<br>');
  }

  gbiRomanHasCalculated = true;
  gbiRomanInjectProperty('gbi_calculated_price', finalPrice.toFixed(2));
  gbiRomanInjectProperty('Width (cm)', Math.round(width * 10) / 10);
  gbiRomanInjectProperty('Drop (cm)', Math.round(drop * 10) / 10);
  if (unit !== 'cm') {
    gbiRomanInjectProperty('Measured in', gbiRomanUnitWord(unit));
  } else {
    gbiRomanRemoveProperty('Measured in');
  }
}

function resetRomanPrice() {
  gbiRomanHasCalculated = false;

  const priceDisplay = document.getElementById('gbi-roman-display-price');
  if (priceDisplay) priceDisplay.innerText = gbiRomanFormatMoney(0);

  const qtyNote = document.getElementById('gbi-roman-qty-note');
  if (qtyNote) qtyNote.innerText = '';

  const breakdown = document.getElementById('gbi-roman-price-breakdown');
  if (breakdown) breakdown.innerHTML = '';

  const form = gbiRomanForm();
  if (!form) return;
  const stale = form.querySelector('input[name="properties[gbi_calculated_price]"]');
  if (stale) stale.remove();
}

function gbiRomanRemoveProperty(propertyName) {
  const form = gbiRomanForm();
  const input = form && form.querySelector('input[name="properties[' + propertyName + ']"]');
  if (input) input.remove();
}

function gbiRomanInjectProperty(propertyName, propertyValue) {
  const form = gbiRomanForm();

  if (!form) {
    console.warn('[GBI Roman] Add to cart form not found.');
    return;
  }

  let existingInput = form.querySelector('input[name="properties[' + propertyName + ']"]');

  if (!existingInput) {
    existingInput = document.createElement('input');
    existingInput.type = 'hidden';
    existingInput.name = 'properties[' + propertyName + ']';
    form.appendChild(existingInput);
  }

  existingInput.value = propertyValue;
}

// The price must follow the variant picker. Themes update [name="id"] via JS
// (no change event in many custom themes), so poll the selected variant id.
function gbiRomanWatchVariant() {
  gbiRomanLastVariantId = gbiRomanVariantId();

  setInterval(function () {
    const id = gbiRomanVariantId();
    if (!id || id === gbiRomanLastVariantId) return;
    gbiRomanLastVariantId = id;

    if (gbiRomanHasCalculated) {
      runRomanCalculation({ silent: true });
    } else {
      resetRomanPrice();
    }
  }, 300);
}

// Delegated so it survives theme section re-renders on variant change.
document.addEventListener('click', function (e) {
  const btn = e.target.closest && e.target.closest('#gbi-roman-calculate-btn');
  if (!btn) return;
  e.preventDefault();
  runRomanCalculation();
});

document.addEventListener('input', function (e) {
  if (e.target.id === 'gbi-roman-width' || e.target.id === 'gbi-roman-drop') {
    gbiRomanValidateSize();
    if (gbiRomanHasCalculated) runRomanCalculation({ silent: true });
  }
});

document.addEventListener('submit', function (e) {
  const form = e.target;

  if (!form.closest('product-form') && (!form.action || !form.action.includes('/cart/add'))) return;
  if (!document.getElementById('gbi-roman-calculate-btn')) return;

  const existingInput = form.querySelector('input[name="properties[gbi_calculated_price]"]');

  if (!existingInput || !parseFloat(existingInput.value)) {
    console.warn('[GBI Roman] Missing calculated price before submit');
    e.preventDefault();
    e.stopImmediatePropagation(); // Stop theme's AJAX script from firing
    alert('Please calculate the Roman Blind price first before adding to cart.');
  }
});

gbiRomanWatchVariant();

document.addEventListener('change', function (e) {
  if (!e.target) return;
  if (e.target.name === 'properties[Cushion]'
    || e.target.name === 'properties[Cushion Filler]'
    || e.target.name === 'properties[Chain Colour]'
    || e.target.name === 'properties[Chain Side]') {
    if (gbiRomanHasCalculated) runRomanCalculation({ silent: true });
  }
});

document.addEventListener('DOMContentLoaded', gbiRomanLabelFillerOptions);
gbiRomanLabelFillerOptions();

document.addEventListener('DOMContentLoaded', gbiRomanLabelChainOptions);
gbiRomanLabelChainOptions();

function gbiRomanOnQuantityChange(e) {
  if (!e.target || e.target.name !== 'quantity') return;
  if (gbiRomanHasCalculated) runRomanCalculation({ silent: true });
}
document.addEventListener('change', gbiRomanOnQuantityChange);
document.addEventListener('input', gbiRomanOnQuantityChange);

document.addEventListener('change', function (e) {
  if (e.target && e.target.name === 'gbi-unit') gbiRomanOnUnitChange();
});
document.addEventListener('DOMContentLoaded', gbiRomanOnUnitChange);
gbiRomanOnUnitChange();
