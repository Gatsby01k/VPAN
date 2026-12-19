// One fee statement, in currency minor units. Each beneficiary is rounded down independently.
export function feeShare(minor, bps) {
  return Number((BigInt(minor) * BigInt(bps)) / 10000n);
}

export function canReleaseShare({ collected, accepted, activated, holdElapsed }) {
  return collected && accepted && activated && holdElapsed;
}
