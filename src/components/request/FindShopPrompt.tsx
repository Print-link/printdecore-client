import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { useOrders } from "../../hooks/useOrders";
import { AskSheet } from "./ShopSearch";

const KEY = "shopPromptSeen";
const seenBefore = (): string[] => {
	try {
		return JSON.parse(sessionStorage.getItem(KEY) || "[]");
	} catch {
		return [];
	}
};

/**
 * When a chosen shop doesn't accept in time, the server starts asking the
 * customer. If they're elsewhere in the app, the question comes to them —
 * once per time it's asked. It stays on the order either way.
 */
export const FindShopPrompt = () => {
	const { user } = useAuth();
	const { data: orders = [] } = useOrders(user?._id);
	const { pathname } = useLocation();
	const navigate = useNavigate();
	const [seen, setSeen] = useState(seenBefore);

	const order = orders.find((o) => o.dispatch?.state === "asking_customer" && !seen.includes(`${o.id}:${o.dispatch.since}`));
	// The order's own pages ask it themselves; a chat isn't interrupted
	if (!order?.dispatch || /\/(order|print-request|print-assistant)(\/|$)/.test(pathname)) return null;

	const close = () => {
		const next = [...seen, `${order.id}:${order.dispatch!.since}`].slice(-20);
		setSeen(next);
		try {
			sessionStorage.setItem(KEY, JSON.stringify(next));
		} catch {
			// Private browsing: it may be asked again after a reload
		}
	};
	return (
		<AskSheet
			open
			orderId={order.id}
			dispatch={order.dispatch}
			onClose={close}
			onDone={() => {
				close();
				navigate(`/home/order/${order.id}`);
			}}
		/>
	);
};
