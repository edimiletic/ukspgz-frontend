// Round-trip fares are stored once. A missing direction uses the opposite city pair.
export function roundTripTravelRate(
  rates: Record<string, Record<string, number> | undefined>,
  from: string,
  to: string
): number | null {
  if (!from || !to) {
    return null;
  }
  const direct = rates[from]?.[to];
  if (typeof direct === 'number') {
    return direct;
  }
  const reverse = rates[to]?.[from];
  return typeof reverse === 'number' ? reverse : null;
}
