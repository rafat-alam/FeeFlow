// Input and currency formatting
function parseRupees(text) {
  const value = text.trim();
  if (!/^(?:\d+|\d{1,2},\d{3})$/.test(value)) return NaN;
  return Number(value.replace(",", ""));
}

const moneyFormat = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function money(paise) {
  return "₹" + moneyFormat.format(paise / 100);
}

// Receipt labels and markup
function receipt(row) {
  const combined = row.name === "Combined";
  const icon = combined ? "Σ" : row.name[0];
  const feeLabel = combined
    ? `App transaction fees (${appRate(row)})`
    : `App transaction fee (${row.rate}%)`;
  const walletNote = row.wallet ? `${WALLET_RATE}% of displayed amount` : "no fee up to ₹1000";
  const taxNote = row.wallet ? `${TAX_RATE}% of wallet load fee` : "no wallet load fee";

  function line(sign, label, value, style = "", note = "") {
    const detail = note ? ` <span class="basis">(${note})</span>` : "";
    return `
      <div class="row ${style}">
        <dt>
          <span class="op" aria-hidden="true">${sign}</span>
          <span>${label}${detail}</span>
        </dt>
        <dd>${money(value)}</dd>
      </div>`;
  }

  return `
    <div class="receipt ${row.name.toLowerCase()}">
      <h3><i aria-hidden="true">${icon}</i>${row.name}</h3>
      <dl>
        ${line("", "Amount received", row.received, "key")}
        ${line("+", feeLabel, row.fee)}
        ${line("=", combined ? "Shown across apps" : "Shown in app", row.displayed, "key subtotal")}
        ${line("+", "SBI Card wallet load fee", row.wallet, "", walletNote)}
        ${line("+", "Tax", row.tax, "", taxNote)}
        ${line("=", "Total you’ll pay", row.total, "final")}
      </dl>
    </div>`;
}

// Connect the calculator to the page
const byId = id => document.getElementById(id);
const input = byId("amount");
const slider = byId("slider");
const presets = document.querySelectorAll(".presets button");
const tiers = document.querySelectorAll(".tier");
const copy = byId("copy");
const copyIcon = copy.innerHTML;
let totalPaise = null;
let copyTimer;

slider.max = MAX_RUPEES;

function update() {
  const rupees = parseRupees(input.value);
  const valid = rupees >= 1 && rupees <= MAX_RUPEES;
  const error = !valid && input.value !== "";
  const rows = valid ? calculate(rupees) : [];

  const summary = rows[rows.length - 1];
  totalPaise = valid ? summary.total : null;
  byId("feeRate").textContent = valid ? `(${overallRate(summary)})` : "";
  byId("error").textContent = error
    ? `Please enter ₹1 to ₹${MAX_RUPEES.toLocaleString("en-IN")} in whole rupees.`
    : "";
  input.setAttribute("aria-invalid", error);
  byId("fees").hidden = !valid;
  byId("apps").innerHTML = rows.map(receipt).join("");
  copy.disabled = !valid;

  byId("principal").textContent = valid ? money(rupees * 100) : "—";
  byId("charge").textContent = valid ? money(totalPaise - rupees * 100) : "—";
  byId("total").textContent = valid ? money(totalPaise) : "—";

  const position = valid ? rupees : 1;
  slider.value = position;
  slider.setAttribute("aria-valuetext", "₹" + position.toLocaleString("en-IN"));
  slider.style.setProperty("--pct", 100 * (position - 1) / (MAX_RUPEES - 1) + "%");

  presets.forEach((button, index) => {
    button.setAttribute("aria-pressed", rupees === PRESETS[index]);
  });

  // The first two tiers both use Amazon. Each further tier adds one app.
  const tier = rupees <= FREE_WITHDRAWAL ? 0 : rows.filter(r => r.name !== "Combined").length;
  tiers.forEach((element, index) => {
    element.classList.toggle("active", valid && index === tier);
  });
}

// Keyboard, slider, presets and theme controls
function setAmount(rupees) {
  input.value = rupees.toLocaleString("en-IN");
  update();
}

input.oninput = update;
input.onfocus = () => {
  if (totalPaise) input.value = String(parseRupees(input.value));
  input.select();
};
input.onblur = () => {
  if (totalPaise) setAmount(parseRupees(input.value));
};
input.onkeydown = event => {
  if (event.key === "Enter") input.blur();
};

slider.oninput = () => setAmount(Number(slider.value));
presets.forEach((button, index) => {
  button.onclick = () => setAmount(PRESETS[index]);
});

byId("reset").onclick = () => {
  input.value = "";
  update();
  input.focus();
};

byId("theme").onclick = event => {
  const dark = document.documentElement.classList.toggle("dark");
  event.currentTarget.setAttribute("aria-pressed", dark);
};

// Offline browsers may restrict clipboard access. Select the total for manual copying.
copy.onclick = async () => {
  try {
    await navigator.clipboard.writeText((totalPaise / 100).toFixed(2));
    copy.textContent = "Copied";
  } catch {
    const range = document.createRange();
    range.selectNodeContents(byId("total"));
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    copy.textContent = "Selected";
  }

  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => {
    copy.innerHTML = copyIcon;
  }, 1600);
};

// Render the initial amount from the HTML input.
update();
