const GBI_MASTER_CONFIG = {
  lining: {
    "Standard Ivory": 5.00,
    "Ivory Sateen": 5.00,
    "Poly Cotton": 5.00,
    "Satin Lined": 10.00,
    "Blackout": 7.00,
    "Thermal Lining": 9.00,
    "Thermal Blackout": 14.00,
    "Unlined": 0.00
  },
  style: {
    "Eyelet": { fullness: 1.7, labor: 73.00 },
    "Double Pinch Pleat": { fullness: 2.5, labor: 73.00 },
    "Wave": { fullness: 2.2, labor: 55.00 },
    "3inch Pencil Pleat": { fullness: 2.0, labor: 50.00 },
    "6inch Pencil Pleat": { fullness: 2.0, labor: 50.00 }
  },
  hemAllowance: 30
};

// "Thermal  Lining" / "thermal lining" / "THERMAL-LINING" all resolve to the same key.
function gbiNormalise(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function gbiLookup(table, value) {
  if (value == null) return undefined;
  if (Object.prototype.hasOwnProperty.call(table, value)) return table[value];
  const wanted = gbiNormalise(value);
  for (const key of Object.keys(table)) {
    if (gbiNormalise(key) === wanted) return table[key];
  }
  return undefined;
}

function gbiVariantData() {
  const el = document.getElementById('gbi-variant-data');
  if (!el) return null;
  try {
    return JSON.parse(el.textContent);
  } catch (e) {
    console.warn('[GBI] Could not parse variant data', e);
    return null;
  }
}

function gbiProductForm() {
  return document.querySelector('product-form form[action*="/cart/add"]')
    || document.querySelector('form[action*="/cart/add"]');
}

function gbiCurrentVariantId() {
  const form = gbiProductForm();
  const input = form && form.querySelector('[name="id"]');
  const value = input && (input.value || input.getAttribute('value'));
  return value ? String(value).trim() : null;
}

// Reads Lining / Style from the SELECTED VARIANT, which works no matter how the
// theme renders the option picker (radios, swatches, dropdowns, custom markup).
function gbiOptionsFromVariant() {
  const data = gbiVariantData();
  const variantId = gbiCurrentVariantId();
  if (!data || !variantId) return {};

  const values = data.variants ? data.variants[variantId] : null;
  if (!values) return {};

  const names = data.optionNames || [];
  const result = {};
  names.forEach((name, index) => {
    const key = gbiNormalise(name);
    if (key.indexOf('lining') !== -1) result.lining = values[index];
    if (key.indexOf('style') !== -1 || key.indexOf('heading') !== -1 || key.indexOf('pleat') !== -1) {
      result.style = values[index];
    }
  });
  return result;
}

// Legacy DOM scraping, kept only as a fallback when the variant map is unavailable.
function gbiValueFromDom(name) {
  const legends = document.querySelectorAll('fieldset legend');
  for (const legend of legends) {
    if (legend.textContent.trim().includes(name)) {
      const checkedInput = legend.parentElement.querySelector('input[type="radio"]:checked');
      if (checkedInput) return checkedInput.value.trim();
    }
  }

  const labels = document.querySelectorAll('label');
  for (const label of labels) {
    if (label.textContent.trim().includes(name)) {
      const selectId = label.getAttribute('for');
      const select = selectId ? document.getElementById(selectId) : null;
      if (select && select.value) return select.value.trim();
    }
  }

  return null;
}

function gbiFormatMoney(amount) {
  const data = gbiVariantData() || {};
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

// Matching-cushion add-on. Mirrors the standalone cushion calculator:
// fabric cost per metre x multiplier + labour + postage.
function gbiNumberFrom(id, fallback) {
  const el = document.getElementById(id);
  const value = parseFloat(el && el.value);
  return isNaN(value) ? fallback : value;
}

function gbiCushionSelected() {
  const checked = document.querySelector('input[name="properties[Cushion]"]:checked');
  return !!checked && gbiNormalise(checked.value) === 'yes';
}

function gbiCushionPrice(fabricRRP) {
  return (fabricRRP * gbiNumberFrom('gbi-cushion-multiplier', 0.6))
    + gbiNumberFrom('gbi-cushion-labour', 25.00)
    + gbiNumberFrom('gbi-cushion-postage', 10.00);
}

// Tiebacks add-on. Sold in pairs only; Plain and Piped are the same price.
// Client's formula: 0.8m x fabric cost per metre + labour + postage.
function gbiTiebacksSelected() {
  const checked = document.querySelector('input[name="properties[Tiebacks]"]:checked');
  return !!checked && gbiNormalise(checked.value) === 'yes';
}

function gbiTiebackPrice(fabricRRP) {
  return (fabricRRP * gbiNumberFrom('gbi-tieback-multiplier', 0.8))
    + gbiNumberFrom('gbi-tieback-labour', 48.00)
    + gbiNumberFrom('gbi-tieback-postage', 10.00);
}

// Size limits are configured in centimetres; the customer sees them in
// whichever unit they picked. A blank setting means no limit.
function gbiLimit(id) {
  const el = document.getElementById(id);
  if (!el || el.value === '') return null;
  const value = parseFloat(el.value);
  return isNaN(value) || value <= 0 ? null : value;
}

function gbiFromCm(cm, unit) {
  return Math.round((cm / (GBI_UNITS[unit] || 1)) * 100) / 100;
}

function gbiRangeText(minCm, maxCm, unit) {
  const word = gbiUnitWord(unit);
  if (minCm !== null && maxCm !== null) {
    return gbiFromCm(minCm, unit) + ' - ' + gbiFromCm(maxCm, unit) + ' ' + word;
  }
  if (minCm !== null) return 'Minimum ' + gbiFromCm(minCm, unit) + ' ' + word;
  if (maxCm !== null) return 'Maximum ' + gbiFromCm(maxCm, unit) + ' ' + word;
  return '';
}

// Shows the allowed range under each box, in the unit on screen.
function gbiShowSizeHints() {
  const unit = gbiSelectedUnit();
  const ranges = {
    width: gbiRangeText(gbiLimit('gbi-min-width'), gbiLimit('gbi-max-width'), unit),
    drop: gbiRangeText(gbiLimit('gbi-min-drop'), gbiLimit('gbi-max-drop'), unit)
  };
  Array.prototype.forEach.call(document.querySelectorAll('.gbi-size-hint'), function (el) {
    el.textContent = ranges[el.getAttribute('data-gbi-hint')] || '';
  });
}

function gbiSizeError(message) {
  const el = document.getElementById('gbi-size-error');
  if (!el) return;
  el.textContent = message || '';
  el.style.display = message ? 'block' : 'none';
}

function gbiFieldError(name, cmValue, minId, maxId, unit) {
  if (cmValue <= 0) return '';
  const min = gbiLimit(minId);
  const max = gbiLimit(maxId);
  const word = gbiUnitWord(unit);
  if (min !== null && cmValue < min) {
    return name + ' must be at least ' + gbiFromCm(min, unit) + ' ' + word + '.';
  }
  if (max !== null && cmValue > max) {
    return name + ' must be no more than ' + gbiFromCm(max, unit) + ' ' + word + '.';
  }
  return '';
}

// Checks as the customer types, marks the offending box and shows the message
// inline. Returns false when something is out of range.
function gbiValidateSize() {
  const unit = gbiSelectedUnit();
  const widthEl = document.getElementById('gbi-width');
  const dropEl = document.getElementById('gbi-drop');

  const widthCm = gbiToCm(parseFloat(widthEl && widthEl.value) || 0, unit);
  const dropCm = gbiToCm(parseFloat(dropEl && dropEl.value) || 0, unit);

  const widthError = gbiFieldError('Width', widthCm, 'gbi-min-width', 'gbi-max-width', unit);
  const dropError = gbiFieldError('Drop', dropCm, 'gbi-min-drop', 'gbi-max-drop', unit);

  if (widthEl) widthEl.style.borderColor = widthError ? '#c0392b' : '#ccc';
  if (dropEl) dropEl.style.borderColor = dropError ? '#c0392b' : '#ccc';

  const messages = [widthError, dropError].filter(Boolean);
  gbiSizeError(messages.join(' '));
  return messages.length === 0;
}

// Customers can measure in mm, cm or inches. Everything downstream works in
// cm, so convert as early as possible and keep the cart property in cm.
const GBI_UNITS = { mm: 0.1, cm: 1, in: 2.54 };

function gbiSelectedUnit() {
  const checked = document.querySelector('input[name="gbi-unit"]:checked');
  const unit = checked ? checked.value : 'cm';
  return GBI_UNITS[unit] ? unit : 'cm';
}

function gbiToCm(value, unit) {
  return value * (GBI_UNITS[unit] || 1);
}

function gbiUnitWord(unit) {
  return unit === 'in' ? 'inches' : unit;
}

let gbiLastUnit = null;

// Switching unit keeps the measurement the customer already typed.
function gbiOnUnitChange() {
  const next = gbiSelectedUnit();
  const previous = gbiLastUnit || next;
  gbiLastUnit = next;

  if (next !== previous) {
    ['gbi-width', 'gbi-drop'].forEach(function (id) {
      const el = document.getElementById(id);
      const value = parseFloat(el && el.value);
      if (isNaN(value)) return;
      const cm = gbiToCm(value, previous);
      el.value = Math.round((cm / (GBI_UNITS[next] || 1)) * 100) / 100;
    });
  }

  const word = gbiUnitWord(next);
  Array.prototype.forEach.call(document.querySelectorAll('.gbi-unit-label'), function (el) {
    el.textContent = word;
  });

  gbiShowSizeHints();
  gbiValidateSize();

  if (gbiHasCalculated) runGbiCalculation({ silent: true });
}

// The product page shows the line total, so the price follows the quantity box.
// The cart property stays per unit - Shopify multiplies it by the line quantity.
function gbiQuantity() {
  const form = gbiProductForm();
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

let gbiHasCalculated = false;
let gbiLastVariantId = null;

function runGbiCalculation(options) {
  const silent = !!(options && options.silent);

  const widthInput = document.getElementById('gbi-width');
  const dropInput = document.getElementById('gbi-drop');
  const unit = gbiSelectedUnit();
  const width = gbiToCm(parseFloat(widthInput && widthInput.value) || 0, unit);
  const drop = gbiToCm(parseFloat(dropInput && dropInput.value) || 0, unit);

  if (!gbiValidateSize()) {
    resetGbiPrice();
    return;
  }

  if (width <= 0 || drop <= 0) {
    if (!silent) alert('Please enter valid width and drop.');
    resetGbiPrice();
    return;
  }

  const fromVariant = gbiOptionsFromVariant();
  const styleName = fromVariant.style || gbiValueFromDom('Style');
  const liningName = fromVariant.lining || gbiValueFromDom('Lining');

  if (!styleName || !liningName) {
    if (!silent) alert('Please select Style and Lining variants.');
    resetGbiPrice();
    return;
  }

  const style = gbiLookup(GBI_MASTER_CONFIG.style, styleName);
  const liningCost = gbiLookup(GBI_MASTER_CONFIG.lining, liningName);

  if (!style || liningCost === undefined) {
    console.warn('[GBI] Mapping missing for selected options:', styleName, liningName);
    if (!silent) alert('Pricing is not configured for the selected options. Please contact us.');
    resetGbiPrice();
    return;
  }

  const fabricRRP = parseFloat(document.getElementById('gbi-meta-metre-cost') && document.getElementById('gbi-meta-metre-cost').value) || 0;
  const verticalRepeat = parseFloat(document.getElementById('gbi-meta-vertical-repeat') && document.getElementById('gbi-meta-vertical-repeat').value) || 0;
  const rollWidth = parseFloat(document.getElementById('gbi-meta-roll-width') && document.getElementById('gbi-meta-roll-width').value) || 140;
  const postage = parseFloat(document.getElementById('gbi-fixed-postage') && document.getElementById('gbi-fixed-postage').value) || 20.00;

  const totalWidthNeeded = width * style.fullness;
  // Step 1: Strictly round up to the next whole width
  const numWidths = Math.ceil(totalWidthNeeded / rollWidth);

  // Step 2: Calculate cut length per width (rounded up to 1 decimal place)
  const cutLength = Math.ceil(((drop + GBI_MASTER_CONFIG.hemAllowance + verticalRepeat) / 100) * 10) / 10;

  // Step 3: Total Meterage (rounded up to 1 decimal place)
  const totalMeterage = Math.ceil((cutLength * numWidths) * 10) / 10;

  // Step 4: Final Costing
  const fabricTotal = totalMeterage * fabricRRP;
  const liningTotal = totalMeterage * liningCost;
  const laborTotal = numWidths * style.labor;
  const curtainPrice = fabricTotal + liningTotal + laborTotal + postage;

  const cushionTotal = gbiCushionSelected() ? gbiCushionPrice(fabricRRP) : 0;
  const tiebackTotal = gbiTiebacksSelected() ? gbiTiebackPrice(fabricRRP) : 0;
  const finalPrice = curtainPrice + cushionTotal + tiebackTotal;

  console.log('[GBI] Breakdown', {
    style: styleName,
    lining: liningName,
    liningRatePerMetre: liningCost,
    numWidths: numWidths,
    totalMeterage: totalMeterage,
    fabricTotal: fabricTotal,
    liningTotal: liningTotal,
    laborTotal: laborTotal,
    postage: postage,
    curtainPrice: curtainPrice,
    cushionTotal: cushionTotal,
    tiebackTotal: tiebackTotal,
    finalPrice: finalPrice
  });

  const quantity = gbiQuantity();

  const priceDisplay = document.getElementById('gbi-display-price');
  if (priceDisplay) {
    priceDisplay.innerText = gbiFormatMoney(finalPrice * quantity);
  }

  const qtyNote = document.getElementById('gbi-qty-note');
  if (qtyNote) {
    qtyNote.innerText = quantity > 1
      ? quantity + ' \u00d7 ' + gbiFormatMoney(finalPrice) + ' each'
      : '';
  }

  const breakdown = document.getElementById('gbi-price-breakdown');
  if (breakdown) {
    breakdown.innerHTML = [
      totalMeterage.toFixed(1) + 'm fabric @ ' + gbiFormatMoney(fabricRRP) + '/m',
      liningName + ' lining @ ' + gbiFormatMoney(liningCost) + '/m',
      numWidths + ' width(s) ' + styleName + ' making @ ' + gbiFormatMoney(style.labor),
      'Delivery ' + gbiFormatMoney(postage)
    ].concat(
      cushionTotal > 0 ? ['Matching cushion ' + gbiFormatMoney(cushionTotal)] : []
    ).concat(
      tiebackTotal > 0 ? ['Tiebacks (pair) ' + gbiFormatMoney(tiebackTotal)] : []
    ).join('<br>');
  }

  gbiHasCalculated = true;
  gbiInjectProperty('gbi_calculated_price', finalPrice.toFixed(2));
  gbiInjectProperty('Width (cm)', Math.round(width * 10) / 10);
  gbiInjectProperty('Drop (cm)', Math.round(drop * 10) / 10);
  if (unit !== 'cm') {
    gbiInjectProperty('Measured in', gbiUnitWord(unit));
  } else {
    gbiRemoveProperty('Measured in');
  }

  if (cushionTotal > 0) {
    gbiInjectProperty('Cushion Price', gbiFormatMoney(cushionTotal));
  } else {
    gbiRemoveProperty('Cushion Price');
  }

  if (tiebackTotal > 0) {
    gbiInjectProperty('Tieback Price', gbiFormatMoney(tiebackTotal));
  } else {
    gbiRemoveProperty('Tieback Price');
  }
}

function gbiRemoveProperty(propertyName) {
  const form = gbiProductForm();
  const input = form && form.querySelector('input[name="properties[' + propertyName + ']"]');
  if (input) input.remove();
}

function resetGbiPrice() {
  gbiHasCalculated = false;

  const priceDisplay = document.getElementById('gbi-display-price');
  if (priceDisplay) priceDisplay.innerText = gbiFormatMoney(0);

  const qtyNote = document.getElementById('gbi-qty-note');
  if (qtyNote) qtyNote.innerText = '';

  const breakdown = document.getElementById('gbi-price-breakdown');
  if (breakdown) breakdown.innerHTML = '';

  const form = gbiProductForm();
  if (!form) return;
  const stale = form.querySelector('input[name="properties[gbi_calculated_price]"]');
  if (stale) stale.remove();
  gbiRemoveProperty('Cushion Price');
  gbiRemoveProperty('Tieback Price');
}

function gbiInjectProperty(propertyName, propertyValue) {
  const form = gbiProductForm();

  if (!form) {
    console.warn('[GBI] Add to cart form not found.');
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
function gbiWatchVariant() {
  gbiLastVariantId = gbiCurrentVariantId();

  setInterval(function () {
    const id = gbiCurrentVariantId();
    if (!id || id === gbiLastVariantId) return;
    gbiLastVariantId = id;

    if (gbiHasCalculated) {
      runGbiCalculation({ silent: true });
    } else {
      resetGbiPrice();
    }
  }, 300);
}

// Delegated so it survives theme section re-renders on variant change.
document.addEventListener('click', function (e) {
  const btn = e.target.closest && e.target.closest('#gbi-calculate-btn');
  if (!btn) return;
  e.preventDefault();
  runGbiCalculation();
});

document.addEventListener('change', function (e) {
  if (!e.target) return;
  if (e.target.name === 'properties[Cushion]'
    || e.target.name === 'properties[Tiebacks]'
    || e.target.name === 'properties[Tieback Edging]') {
    if (gbiHasCalculated) runGbiCalculation({ silent: true });
  }
});

document.addEventListener('input', function (e) {
  if (e.target.id === 'gbi-width' || e.target.id === 'gbi-drop') {
    gbiValidateSize();
    if (gbiHasCalculated) runGbiCalculation({ silent: true });
  }
});

document.addEventListener('submit', function (e) {
  const form = e.target;
  if (!form.closest('product-form')) return;

  const existingInput = form.querySelector('input[name="properties[gbi_calculated_price]"]');

  if (!existingInput || !parseFloat(existingInput.value)) {
    console.warn('[GBI] Missing calculated price before submit');
    e.preventDefault();
    alert('Please calculate the curtain price first.');
  }
});

gbiWatchVariant();

function gbiOnQuantityChange(e) {
  if (!e.target || e.target.name !== 'quantity') return;
  if (gbiHasCalculated) runGbiCalculation({ silent: true });
}
document.addEventListener('change', gbiOnQuantityChange);
document.addEventListener('input', gbiOnQuantityChange);

document.addEventListener('change', function (e) {
  if (e.target && e.target.name === 'gbi-unit') gbiOnUnitChange();
});
document.addEventListener('DOMContentLoaded', gbiOnUnitChange);
gbiOnUnitChange();
