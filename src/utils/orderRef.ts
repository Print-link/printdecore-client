/** An order's number, the same in the app, notifications, emails and at the shop: "ORD-1A2B3C4D" */
export const orderRef = (orderId: string): string => `ORD-${orderId.slice(0, 8).toUpperCase()}`;
