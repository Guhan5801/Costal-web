export function calculateShippingPaise(state: string) {
  const normalizedState = state.toLowerCase().replace(/[^a-z]/g, "");
  return normalizedState === "tamilnadu" || normalizedState === "tn" ? 6000 : 10000;
}
