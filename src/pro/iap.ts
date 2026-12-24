// Apple's purchase system. This is the only place that decides whether Pro is unlocked:
// the App Store's own record is read every time the app opens, so nothing here can be typed in or guessed.
import {
  ErrorCode, fetchProducts, finishTransaction, getAvailablePurchases, initConnection, openRedeemOfferCode,
  purchaseErrorListener, purchaseUpdatedListener, requestPurchase, restorePurchases, type Purchase,
} from 'expo-iap';
import { PRO_ID } from './config';

export type BuyEvent = 'bought' | 'cancelled' | 'pending' | 'failed';

const owns = (p: Purchase) => p.productId === PRO_ID && p.purchaseState === 'purchased' && !('revocationDateIOS' in p && p.revocationDateIOS);

/** Connect once and report purchases, including ones made with an offer code or approved later by a parent. */
export async function connect(onEvent: (e: BuyEvent) => void): Promise<boolean> {
  purchaseUpdatedListener(async (p) => {
    if (p.productId !== PRO_ID) return;
    if (p.purchaseState === 'pending') return onEvent('pending');
    if (owns(p)) onEvent('bought');
    await finishTransaction({ purchase: p, isConsumable: false }).catch(() => {});
  });
  purchaseErrorListener((e) => {
    onEvent(e.code === ErrorCode.UserCancelled ? 'cancelled' : e.code === ErrorCode.DeferredPayment || e.code === ErrorCode.Pending ? 'pending' : 'failed');
  });
  return (await initConnection()) === true;
}

/** What Apple says right now. Throws when it cannot be read, so the caller can keep the last known answer. */
export async function isOwned(): Promise<boolean> {
  return (await getAvailablePurchases({ onlyIncludeActiveItemsIOS: true })).some(owns);
}

/** Price in the buyer's own currency, exactly as Apple will charge it. */
export async function price(): Promise<string | null> {
  const found = await fetchProducts({ skus: [PRO_ID], type: 'in-app' });
  return found?.find((p) => p.id === PRO_ID)?.displayPrice ?? null;
}

export async function buy(): Promise<void> {
  await requestPurchase({ request: { apple: { sku: PRO_ID }, google: { skus: [PRO_ID] } }, type: 'in-app' });
}

export const restore = () => restorePurchases();
export const redeem = async () => { await openRedeemOfferCode(); };
