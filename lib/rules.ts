/** Business rules in one place. Prices are whole NT$. */
export const MIN_BUDGET = 99;
export const MAX_BUDGET = 30000;
/** Share of every sale (commission or resale) that goes to the creator. */
export const CREATOR_SHARE = 0.7;
/** How many jobs one person may hold at once. */
export const MAX_ACTIVE_CLAIMS = 3;
/** How many times a client may send a delivery back. */
export const MAX_REVISIONS = 2;
/** A delivery nobody reviews is accepted after this many days (stated in the terms). */
export const AUTO_ACCEPT_DAYS = 7;
export const TITLE_MAX = 120;
export const DETAIL_MAX = 3000;
export const DELIVERY_MIN = 30;
export const DELIVERY_MAX = 100000;
export const PREVIEW_LENGTH = 160;

export function creatorShare(amount: number): number {
  return Math.floor(amount * CREATOR_SHARE);
}

/** A domain error whose message is safe to show to the user. */
export class AppError extends Error {}
