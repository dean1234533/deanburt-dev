// Fixed 12-payment development agreement maths.
//
// Everything is calculated in whole pence so floating-point error can never make
// a customer pay more or less than the package price. The first (count - 1)
// payments are the price / count rounded to the nearest penny; the final payment
// is whatever remains, so the instalments always sum to exactly the package price.

export const PLAN_MONTHS = 12;

export function splitIntoInstalments(priceGBP, count = PLAN_MONTHS) {
  const totalPence = Math.round(priceGBP * 100);
  const regular = Math.round(totalPence / count);
  const final = totalPence - regular * (count - 1);
  return { totalPence, count, regularPence: regular, finalPence: final };
}

export function formatPence(pence) {
  const pounds = pence / 100;
  const whole = Number.isInteger(pounds);
  return `£${pounds.toLocaleString('en-GB', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

// 'From £1,499' -> 1499. Returns null when no price can be read.
export function parsePackagePrice(label) {
  const match = String(label).replace(/,/g, '').match(/£(\d+(?:\.\d{1,2})?)/);
  return match ? Number(match[1]) : null;
}

export function describeMonthlyPlan(priceGBP) {
  const { regularPence, finalPence, count, totalPence } = splitIntoInstalments(priceGBP);
  const uneven = regularPence !== finalPence;
  return {
    monthly: formatPence(regularPence),
    total: formatPence(totalPence),
    count,
    uneven,
    finalPayment: formatPence(finalPence),
    detail: uneven
      ? `${count - 1} payments of ${formatPence(regularPence)}, then a final payment of ${formatPence(finalPence)}`
      : `${count} payments of ${formatPence(regularPence)}`,
  };
}
