export function formatCurrency(value: number | string | undefined | null): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return '₹0';
  return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export function formatArea(sqft: number | string | undefined | null): string {
  const num = Number(sqft ?? 0);
  if (Number.isNaN(num)) return '0 sq.ft';
  return `${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })} sq.ft`;
}

export function formatDate(isoString: string | undefined | null): string {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function calculateSharePercentage(
  fractionUnits: number,
  totalUnits: number
): number {
  if (!totalUnits || totalUnits <= 0) return 0;
  return (fractionUnits / totalUnits) * 100;
}

export function calculateOwnedArea(
  totalAreaSqft: number | string,
  fractionUnits: number,
  totalUnits: number
): number {
  const area = Number(totalAreaSqft) || 0;
  if (!totalUnits || totalUnits <= 0) return 0;
  return (area * fractionUnits) / totalUnits;
}

export function calculateMonthlyEmi(
  principal: number,
  months: number,
  annualRatePercent = 9.5
): { monthlyEmi: number; totalPayable: number; totalInterest: number } {
  if (principal <= 0 || months <= 0) {
    return { monthlyEmi: 0, totalPayable: 0, totalInterest: 0 };
  }
  const r = annualRatePercent / 12 / 100;
  const factor = Math.pow(1 + r, months);
  const monthlyEmi = (principal * r * factor) / (factor - 1);
  const totalPayable = monthlyEmi * months;
  return {
    monthlyEmi: Math.round(monthlyEmi),
    totalPayable: Math.round(totalPayable),
    totalInterest: Math.round(totalPayable - principal),
  };
}

export function getThreeYearLockEndDate(fromIso: string): string {
  const d = new Date(fromIso);
  if (Number.isNaN(d.getTime())) return '3 years from purchase';
  d.setFullYear(d.getFullYear() + 3);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

