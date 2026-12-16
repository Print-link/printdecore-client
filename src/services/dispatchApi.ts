import axios from "axios";
import type { ApiResponse } from "./api";
import { BASE_URL, getAuthHeaders, handleApiError } from "./orderApi";

/**
 * Finding a shop for an order, as the server sees it. A shop always accepts
 * before the customer pays. Orders from before that have no dispatch.
 */
export interface Dispatch {
	/**
	 * waiting_shop: the chosen shop has 5 minutes to accept · asking_customer: it didn't, find another?
	 * broadcasting: offered to several shops, first to accept gets it · unfilled: nobody has yet
	 * accepted: a shop has it · cancelled: called off
	 */
	state: "waiting_shop" | "asking_customer" | "broadcasting" | "unfilled" | "accepted" | "cancelled";
	mode: "shop" | "broadcast";
	askReason?: "no_reply" | "declined" | "no_quote";
	/** A shop has to price it before it can be paid for */
	needsQuote: boolean;
	/** The shop being waited on, or the one that accepted */
	shopName?: string;
	openOffers: number;
	respondBy?: string;
	since: string;
	serverTime: string;
	canFindAnother: boolean;
	canKeepWaiting: boolean;
	canCancel: boolean;
}

export type DispatchAction = "find-another-shop" | "keep-waiting" | "cancel";

export const dispatchAction = async (orderId: string, action: DispatchAction): Promise<{ message?: string; dispatch?: Dispatch }> => {
	try {
		const response = await axios.post<ApiResponse<Dispatch>>(`${BASE_URL}/orders/${orderId}/${action}`, {}, { headers: getAuthHeaders() });
		return { message: response.data.message, dispatch: response.data.data };
	} catch (error) {
		return handleApiError(error, "We couldn't complete that request. Please try again.");
	}
};

/** Still looking, or waiting on someone: check for news often */
export const isSearching = (d?: Dispatch) => !!d && (d.state === "waiting_shop" || d.state === "asking_customer" || d.state === "broadcasting" || d.state === "unfilled");
