// The browser preview has no App Store: nothing can be bought there. Used only for checking layouts.
import type { BuyEvent } from './iap';

const none = async (): Promise<never> => { throw new Error('No App Store in the browser'); };
export const connect = async (_onEvent: (e: BuyEvent) => void) => false;
export const isOwned: () => Promise<boolean> = none;
export const price = async (): Promise<string | null> => null;
export const buy: () => Promise<void> = none;
export const restore: () => Promise<void> = none;
export const redeem: () => Promise<void> = none;
