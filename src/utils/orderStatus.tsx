import type { ReactNode } from "react";
import {
	CheckCircle,
	ClockCountdown,
	CreditCard,
	CurrencyCircleDollar,
	Package,
	Printer,
	Storefront,
	Truck,
	XCircle,
} from "@phosphor-icons/react";
import type { OrderStatus } from "../services/orderApi";

/**
 * Every status an order can have, as the customer sees it. The shop moves the
 * order through these from the vendor app; anything missing here used to fall
 * back to "Pending", so the customer never saw "Printing" or "Ready".
 */
export interface StatusStyle {
	label: string;
	color: string;
	bg: string;
	border: string;
	dot: string;
	icon: (size: number) => ReactNode;
}

// Few tones, each with a meaning: amber = waiting on someone, ink = being made, green = ready or done, red = turned down
const amber = { color: "text-brand-ink", bg: "bg-brand-tint", border: "border-transparent", dot: "bg-brand" };
const blue = amber;
const green = { color: "text-ok", bg: "bg-ok-tint", border: "border-transparent", dot: "bg-ok" };
const cyan = green;
const violet = { color: "text-ink", bg: "bg-fill", border: "border-transparent", dot: "bg-ink" };
const gray = { color: "text-ink-3", bg: "bg-fill", border: "border-transparent", dot: "bg-ink-3" };

const icon = (C: typeof Package) => (size: number) => <C size={size} weight="regular" />;

export const ORDER_STATUS: Record<OrderStatus, StatusStyle> = {
	PENDING: { ...amber, label: "Quote requested", icon: icon(ClockCountdown) },
	CONFIRMING_AVAILABILITY: { ...amber, label: "Awaiting confirmation", icon: icon(ClockCountdown) },
	QUOTED: { ...blue, label: "Quote ready", icon: icon(CurrencyCircleDollar) },
	AWAITING_PAYMENT: { ...blue, label: "Payment due", icon: icon(CurrencyCircleDollar) },
	PAID: { ...green, label: "Paid", icon: icon(CreditCard) },
	// The shop's steps in between all read as one: in production
	RECEIVED: { ...violet, label: "In production", icon: icon(Printer) },
	IN_PROGRESS: { ...violet, label: "In production", icon: icon(Printer) },
	PRINTING: { ...violet, label: "In production", icon: icon(Printer) },
	QUALITY_CHECK: { ...violet, label: "In production", icon: icon(Printer) },
	READY_FOR_PICKUP: { ...cyan, label: "Ready for pickup", icon: icon(Storefront) },
	OUT_FOR_DELIVERY: { ...cyan, label: "Out for delivery", icon: icon(Truck) },
	DELIVERED: { ...green, label: "Delivered", icon: icon(CheckCircle) },
	COMPLETED: { ...green, label: "Completed", icon: icon(CheckCircle) },
	CANCELLED: { ...gray, label: "Cancelled", icon: icon(XCircle) },
};

export const statusStyle = (status?: string): StatusStyle =>
	ORDER_STATUS[(status || "PENDING").toUpperCase() as OrderStatus] ?? ORDER_STATUS.PENDING;

const red = { color: "text-bad", bg: "bg-bad-tint", border: "border-transparent", dot: "bg-bad" };

/** While a shop is being found, in two or three words */
const SEARCH_LABEL: Record<string, string> = {
	waiting_shop: "Awaiting acceptance",
	broadcasting: "Finding a shop",
	asking_customer: "Action required",
	unfilled: "No shop available",
	accepted: "Preparing quote",
};

/**
 * How to show an order's status: like statusStyle, except an order the shop
 * turned down reads "Declined", not "Cancelled", so the customer knows why.
 */
export const orderStatusStyle = (order: { status?: string; declineReason?: string; dispatch?: { state: string; canFindAnother?: boolean } }): StatusStyle =>
	order.dispatch && ["PENDING", "CONFIRMING_AVAILABILITY"].includes(order.status ?? "") && SEARCH_LABEL[order.dispatch.state]
		? { ...ORDER_STATUS.PENDING, label: order.dispatch.state === "accepted" && order.dispatch.canFindAnother ? "Quote declined" : SEARCH_LABEL[order.dispatch.state] }
		: order.status?.toUpperCase() === "CANCELLED" && order.declineReason
		? { ...red, label: "Declined by shop", icon: ORDER_STATUS.CANCELLED.icon }
		: statusStyle(order.status);

/** The customer's progress: each step covers the statuses the shop may use within it */
export interface OrderStep {
	key: string;
	label: string;
	statuses: OrderStatus[];
	icon: (size: number) => ReactNode;
}

export const ORDER_STEPS: OrderStep[] = [
	{ key: "placed", label: "Placed", statuses: ["PENDING", "CONFIRMING_AVAILABILITY"], icon: icon(ClockCountdown) },
	{ key: "quoted", label: "Accepted", statuses: ["QUOTED", "AWAITING_PAYMENT"], icon: icon(CurrencyCircleDollar) },
	{ key: "paid", label: "Paid", statuses: ["PAID"], icon: icon(CreditCard) },
	// The shop accepting a paid order starts production; RECEIVED is from before that
	{ key: "production", label: "In production", statuses: ["RECEIVED", "IN_PROGRESS", "PRINTING", "QUALITY_CHECK"], icon: icon(Printer) },
	{ key: "ready", label: "Ready", statuses: ["READY_FOR_PICKUP", "OUT_FOR_DELIVERY"], icon: icon(Storefront) },
	{ key: "completed", label: "Completed", statuses: ["DELIVERED", "COMPLETED"], icon: icon(CheckCircle) },
];

/** A step's name for this order: "Ready" and "Completed" depend on how they get it */
export const stepLabel = (step: OrderStep, fulfilmentType?: "delivery" | "pickup"): string => {
	if (step.key === "ready") return fulfilmentType === "delivery" ? "Out for delivery" : "Ready for pickup";
	if (step.key === "completed") return fulfilmentType === "delivery" ? "Delivered" : "Collected";
	return step.label;
};

/** "3:30 PM", "tomorrow, 9:00 AM" or "Tue 12 Nov, 9:00 AM" */
const readyByText = (value?: string): string => {
	if (!value) return "";
	const d = new Date(value);
	if (Number.isNaN(d.getTime())) return "";
	const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
	const today = new Date();
	const tomorrow = new Date(today.getTime() + 86400000);
	if (d.toDateString() === today.toDateString()) return time;
	if (d.toDateString() === tomorrow.toDateString()) return `tomorrow, ${time}`;
	return `${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}, ${time}`;
};

/**
 * One line on where the order is and what happens next — the same words the
 * customer gets in their notification when the shop moves it on.
 */
export const statusNote = (order: {
	status?: string;
	fulfilmentType?: "delivery" | "pickup";
	readyBy?: string;
	shopName?: string;
	shopAccepted?: boolean;
}): { title: string; body: string } | null => {
	const shop = order.shopName?.trim() || "The shop";
	const at = readyByText(order.readyBy);
	const late = order.readyBy ? new Date(order.readyBy).getTime() < Date.now() : false;
	switch ((order.status || "").toUpperCase()) {
		case "PAID":
			if (order.shopAccepted) return { title: "Payment received", body: `${shop} has been notified. You'll get an estimated ready time when production starts.` };
			return { title: "Awaiting acceptance", body: `${shop} has received your order and payment. We'll notify you when production starts.` };
		case "RECEIVED":
		case "IN_PROGRESS":
		case "PRINTING":
		case "QUALITY_CHECK":
			return {
				title: "Your order is in production",
				body: at
					? late
						? `Your order was due ${at} and is running late. We'll notify you when it's ready.`
						: `${shop} has started production. Estimated ready time: ${at}.`
					: `${shop} has started production. We'll notify you when it's ready.`,
			};
		case "READY_FOR_PICKUP":
			return {
				title: "Ready for pickup",
				body: `Collect it from ${order.shopName?.trim() || "the shop"}. Please bring your order number.`,
			};
		case "OUT_FOR_DELIVERY":
			return { title: "Out for delivery", body: "Your order has left the shop and is on its way to you." };
		case "DELIVERED":
		case "COMPLETED":
			return order.fulfilmentType === "delivery"
				? { title: "Delivered", body: "Your order has been delivered. Thank you for choosing Printdecore." }
				: { title: "Collected", body: "Your order has been collected. Thank you for choosing Printdecore." };
		default:
			return null;
	}
};

/** Where the order is on the steps; -1 when it was cancelled */
export const stepIndex = (status?: string): number => {
	const s = (status || "PENDING").toUpperCase() as OrderStatus;
	return ORDER_STEPS.findIndex((step) => step.statuses.includes(s));
};
