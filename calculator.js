// FeeFlow • Calculator settings
// Edit the limits in whole rupees and the rates in percent.
// Apps are filled in order. Keep the "How the fees work" text in sync.
const APPS = [
  { name: "Amazon",   limit: 4878, rate: 2.5 },
  { name: "PhonePe",  limit: 4854, rate: 3 },
  { name: "MobiKwik", limit: 4842, rate: 3.245 },
];

const MAX_RUPEES = APPS.reduce((sum, app) => sum + app.limit, 0);
const PRESETS = [500, 1000, 2500, 5000, MAX_RUPEES];
const FREE_WITHDRAWAL = 975; // ₹975 becomes ₹999.38 in Amazon after its fee.
const WALLET_RATE = 1;
const TAX_RATE = 18;

// Money calculations
// All intermediate amounts are integer paise. Round up at each step.
// Rates have up to three decimal places, so 3.245% becomes 3245 / 100,000.
function percentage(paise, rate) {
  const units = Math.round(rate * 1000);
  return Math.ceil(paise * units / 100_000);
}

/**
 * Split a whole-rupee withdrawal across apps in priority order.
 * Every monetary field in the returned receipts is in paise.
 * The last row always holds the overall figures, even for a single app.
 */
function calculate(rupees) {
  if (!Number.isInteger(rupees) || rupees < 1 || rupees > MAX_RUPEES) {
    throw new RangeError("Withdrawal must be a whole rupee amount within the supported range.");
  }

  const rows = [];
  let remaining = rupees;

  for (const app of APPS) {
    if (remaining === 0) break;

    const portion = Math.min(remaining, app.limit);
    remaining -= portion;

    const received = portion * 100;
    const fee = percentage(received, app.rate);
    const displayed = received + fee;

    // Eligibility depends on the entire withdrawal, even for a small last split.
    const wallet = rupees <= FREE_WITHDRAWAL ? 0 : percentage(displayed, WALLET_RATE);
    const tax = percentage(wallet, TAX_RATE);
    const total = displayed + wallet + tax;

    rows.push({ name: app.name, rate: app.rate, received, fee, displayed, wallet, tax, total });
  }

  // Sum the individually rounded components so the receipts always reconcile.
  if (rows.length > 1) {
    const combined = { name: "Combined" };
    for (const key of ["received", "fee", "displayed", "wallet", "tax", "total"]) {
      combined[key] = rows.reduce((sum, row) => sum + row[key], 0);
    }
    rows.push(combined);
  }

  return rows;
}

// Percentages are display-only. Never use them to recalculate the charge.
// Scale before dividing to avoid a floating-point error at an exact boundary.
function effectiveRate(costPaise, receivedPaise, digits) {
  const scale = 10 ** digits;
  const units = Math.ceil(costPaise * 100 * scale / receivedPaise);
  return (units / scale).toFixed(digits) + "%";
}

function appRate(row) {
  return effectiveRate(row.fee, row.received, 3);
}

function overallRate(row) {
  return effectiveRate(row.total - row.received, row.received, 2);
}
