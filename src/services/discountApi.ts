import axios from "axios";
import type { ApiResponse } from "./api";
import { BASE_URL, getAuthHeaders, handleApiError } from "./orderApi";

const FAILED = "We couldn't check this code. Please try again.";

/** What a code takes off an order that hasn't been placed yet. The server works it out again when it is. */
export const checkDiscount = async (input: { code: string; branchId: string; total: number }): Promise<{ code: string; discountAmount: number }> => {
	try {
		const response = await axios.post<ApiResponse<{ code: string; discountAmount: number }>>(`${BASE_URL}/discounts/check`, input, { headers: getAuthHeaders() });
		if (!response.data.data) throw new Error(FAILED);
		return response.data.data;
	} catch (error) {
		return handleApiError(error, FAILED);
	}
};

/** Add a code to an unpaid order */
export const applyDiscount = async (orderId: string, code: string): Promise<void> => {
	try {
		await axios.post(`${BASE_URL}/orders/${orderId}/discount`, { code }, { headers: getAuthHeaders() });
	} catch (error) {
		return handleApiError(error, FAILED);
	}
};

export const removeDiscount = async (orderId: string): Promise<void> => {
	try {
		await axios.delete(`${BASE_URL}/orders/${orderId}/discount`, { headers: getAuthHeaders() });
	} catch (error) {
		return handleApiError(error, "We couldn't remove this code. Please try again.");
	}
};
