import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { dispatchAction, type DispatchAction } from "../services/dispatchApi";

/** Find another shop, keep waiting, or cancel — and show the result everywhere the order appears */
export const useDispatchActions = (orderId: string) => {
	const queryClient = useQueryClient();
	const [busy, setBusy] = useState<DispatchAction | null>(null);

	const run = async (action: DispatchAction): Promise<boolean> => {
		setBusy(action);
		let ok = true;
		try {
			const { message } = await dispatchAction(orderId, action);
			if (message) toast.success(message);
		} catch (err) {
			ok = false;
			// Often good news: a shop accepted just before the tap
			toast.info(err instanceof Error ? err.message : "We couldn't complete that request. Please try again.");
		}
		await Promise.all([
			queryClient.invalidateQueries({ queryKey: ["order", orderId] }),
			queryClient.invalidateQueries({ queryKey: ["orders"] }),
			queryClient.invalidateQueries({ queryKey: ["printRequest"] }),
			queryClient.invalidateQueries({ queryKey: ["quotations", orderId] }),
		]);
		setBusy(null);
		return ok;
	};

	return { busy, run };
};
