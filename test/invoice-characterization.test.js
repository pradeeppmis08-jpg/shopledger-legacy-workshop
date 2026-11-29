var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');
var reports = require('../lib/reports');

test('invoice uses the same HSN GST slab and total as the billed order', function () {
  var items = [{ id: 1, name: 'Rice', hsn: '1006', price: 100, qty: 1 }];
  var ledgerFigures = pricing.computeTotals(items, '');
  var invoiceFigures = invoice.computeInvoiceFigures({ items: items });

  assert.equal(ledgerFigures.tax, 5);
  assert.equal(ledgerFigures.total, 105);
  assert.equal(invoiceFigures.tax, ledgerFigures.tax);
  assert.equal(invoiceFigures.cgst, ledgerFigures.cgst);
  assert.equal(invoiceFigures.sgst, ledgerFigures.sgst);
  assert.equal(invoiceFigures.total, ledgerFigures.total);
  assert.equal(invoiceFigures.rows[0].gstPercent, 5);
  assert.equal(invoiceFigures.rows[0].lineTax, 5);
});

test('invoice matches the billed coupon discount, post-discount tax, and total', function () {
  var items = [{ id: 2, name: 'Grocery', hsn: '1006', price: 2000, qty: 1 }];
  var ledgerFigures = pricing.computeTotals(items, 'SAVE10');
  var invoiceFigures = invoice.computeInvoiceFigures({ items: items, coupon: 'SAVE10' });

  assert.equal(ledgerFigures.discount, 150);
  assert.equal(ledgerFigures.tax, 92.5);
  assert.equal(ledgerFigures.total, 1942.5);
  assert.equal(invoiceFigures.discount, ledgerFigures.discount);
  assert.equal(invoiceFigures.tax, ledgerFigures.tax);
  assert.equal(invoiceFigures.cgst, ledgerFigures.cgst);
  assert.equal(invoiceFigures.sgst, ledgerFigures.sgst);
  assert.equal(invoiceFigures.total, ledgerFigures.total);
  assert.equal(invoiceFigures.rows[0].lineTax, 92.5);
});

test('GST reconciliation reports matching invoice and stored ledger figures', function () {
  var db = {
    products: [],
    customers: [],
    orders: [{
      id: 1001,
      date: '2026-11-29',
      customer: 'Walk-in',
      coupon: '',
      items: [{ id: 1, name: 'Rice', hsn: '1006', price: 100, qty: 1 }],
      subtotal: 100,
      discount: 0,
      tax: 5,
      total: 105
    }]
  };
  var result = reports.getGstReconciliation(db);

  assert.equal(result.totalChecked, 1);
  assert.equal(result.mismatchCount, 0);
  assert.equal(result.totalDelta, 0);
  assert.deepEqual(result.rows[0], {
    orderId: 1001,
    date: '2026-11-29',
    customer: 'Walk-in',
    coupon: '',
    ledgerSubtotal: 100,
    ledgerDiscount: 0,
    ledgerTax: 5,
    ledgerTotal: 105,
    invoiceDiscount: 0,
    invoiceTax: 5,
    invoiceTotal: 105,
    delta: 0,
    matched: true
  });
});

test('rendered invoice shows the billed total without a mismatch warning', function () {
  var html = invoice.render({
    id: 1001,
    date: '2026-11-29',
    items: [{ name: 'Rice', hsn: '1006', price: 100, qty: 1 }],
    total: 105
  });

  assert.doesNotMatch(html, /Invoice computed total/);
  assert.match(html, /105\.00/);
});
