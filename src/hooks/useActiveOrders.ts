import { useMemo } from "react";
import { useAuth } from "./useAuth";
import { useOrders } from "./useOrders";
import { money } from "../services/pricingApi";
import type { Order, OrderStatus } from "../services/orderApi";

/** Waiting on the customer: a price to accept and pay */
const TO_PAY: OrderStatus[] = ["QUOTED", "AWAITING_PAYMENT"];
/** Ready for them: collect it, or it's arriving */
const READY: OrderStatus[] = ["READY_FOR_PICKUP", "OUT_FOR_DELIVERY"];
/** Waiting on a shop or the team */
const WAITING: OrderStatus[] = ["PENDING", "CONFIRMING_AVAILABILITY", "PAID"];
/** Being made */
const MAKING: OrderStatus[] = ["RECEIVED", "IN_PROGRESS", "PRINTING", "QUALITY_CHECK"];

const RANK = (s: OrderStatus) => (TO_PAY.includes(s) ? 0 : READY.includes(s) ? 1 : WAITING.includes(s) ? 2 : MAKING.includes(s) ? 3 : 9);

export type ActiveOrder = {
	order: Order;
	/** What's happening, in a few words */
	line: string;
	/** Needs the customer to do something */
	toPay: boolean;
	/** Waiting for their answer: find another shop? */
	asking: boolean;
	/** Someone else is on it; the customer just waits */
	waiting: boolean;
	/** Ready to collect, or arriving */
	ready: boolean;
};

const shopOf = (o: Order) => (o as Order & { branch?: { name?: string } }).branch?.name;

/** The shop didn't take it, or nobody has: the customer chooses what's next */
const needsAnswer = (o: Order) => o.dispatch?.state === "asking_customer" || o.dispatch?.state === "unfilled";

const describe = (o: Order): string => {
	const d = o.dispatch;
	const shop = d ? d.shopName : shopOf(o);
	const due = o.amountDue ?? o.totalPrice;
	const total = due ? money(due) : "";
	if (d?.state === "asking_customer") return "Find another print shop?";
	if (d?.state === "unfilled") return "No print shop available yet";
	if (d?.state === "broadcasting") return "Finding a print shop";
	if (d?.state === "waiting_shop") return `Waiting for ${shop ?? "the shop"} to accept`;
	switch (o.status) {
		case "QUOTED":
			return total ? `Quote ready: ${total}` : "Your quote is ready";
		case "AWAITING_PAYMENT":
			return total ? `Pay ${total} to start production` : "Pay to start production";
		case "PENDING":
			return d?.canFindAnother ? "Quote declined" : d && shop ? `${shop} is preparing your quote` : "Your quote is being prepared";
		case "CONFIRMING_AVAILABILITY":
			return `${shop ?? "The shop"} is confirming your order`;
		case "PAID":
			return o.channel === "marketplace" && !d ? `${shop ?? "The shop"} is reviewing your order` : "Paid. Production starts soon";
		case "READY_FOR_PICKUP":
			return "Ready for pickup";
		case "OUT_FOR_DELIVERY":
			return "On its way to you";
		default:
			return "Being printed";
	}
};

/**
 * The customer's orders that aren't finished, most urgent first: to pay,
 * ready, waiting, being made. Shares the order list with My orders, so it
 * costs no extra requests and stays current with it.
 */
export const useActiveOrders = () => {
	const { user } = useAuth();
	const { data: orders = [] } = useOrders(user?._id);

	return useMemo(() => {
		const active: ActiveOrder[] = orders
			.filter((o) => RANK(o.status) < 9)
			.sort((a, b) => (needsAnswer(a) ? 0 : RANK(a.status)) - (needsAnswer(b) ? 0 : RANK(b.status)) || new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime())
			.map((order) => ({
				order,
				line: describe(order),
				asking: needsAnswer(order),
				toPay: TO_PAY.includes(order.status),
				waiting: WAITING.includes(order.status) && !needsAnswer(order),
				ready: READY.includes(order.status),
			}));
		const toPay = active.filter((a) => a.toPay).length;
		/** What the badges count: orders waiting on the customer (answer, pay, collect, receive) */
		const attention = toPay + active.filter((a) => a.asking).length + active.filter((a) => a.ready).length;
		return { active, count: active.length, toPay, attention };
	}, [orders]);
};
