export function feeShare(minor: number, bps: number): number;
export function canReleaseShare(conditions: {
  collected: boolean;
  accepted: boolean;
  activated: boolean;
  holdElapsed: boolean;
}): boolean;
