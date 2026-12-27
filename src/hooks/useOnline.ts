import { useEffect, useRef, useSyncExternalStore } from "react";
import { onlineManager } from "@tanstack/react-query";

// It only hears changes, so tell it when the app is opened with no network
if (navigator.onLine === false) onlineManager.setOnline(false);

/** Whether there's a network. Queries wait while there isn't, and carry on when it's back. */
export const useOnline = () =>
	useSyncExternalStore(
		(changed) => onlineManager.subscribe(changed),
		() => onlineManager.isOnline(),
	);

/** For the few pages that load without a query: run this when the connection returns. */
export const useReconnect = (run: () => void) => {
	const latest = useRef(run);
	useEffect(() => {
		latest.current = run;
	});
	useEffect(
		() =>
			onlineManager.subscribe((online) => {
				if (online) latest.current();
			}),
		[],
	);
};
