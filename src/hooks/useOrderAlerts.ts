import { toast } from "react-toastify";
import { usePushState } from "./usePwa";
import { disablePush, enablePush, sendTestPush, type PushState } from "../pwa/push";
import { openInstallGuide } from "../pwa/install";

/** What each state of order alerts on this device means, in a few words */
export const ALERT_TEXT: Record<PushState, string> = {
	loading: "Checking…",
	unsupported: "Not available in this browser",
	"needs-install": "Add the app to your Home Screen first",
	denied: "Blocked in your browser settings",
	off: "Get notified when your price is ready",
	on: "On — even when the app is closed",
	unavailable: "Not available yet",
};

/** Order alerts on this device: one tap turns them on (or shows the iPhone install steps) */
export const useOrderAlerts = () => {
	const pushState = usePushState();
	const toggleAlerts = async () => {
		if (pushState === "needs-install") return openInstallGuide();
		if (pushState === "denied") return toast.info("Notifications are blocked. Allow them for this site in your browser settings, then try again.");
		if (pushState === "unsupported" || pushState === "unavailable" || pushState === "loading") return;
		if (pushState === "on") {
			if (!window.confirm("Turn off order alerts on this device?")) return;
			await disablePush();
			return toast.info("Order alerts are off on this device");
		}
		try {
			const result = await enablePush();
			if (result === "on") {
				toast.success("Order alerts are on");
				sendTestPush().catch(() => {});
			} else if (result === "denied") toast.info("Notifications were blocked. You can allow them in your browser settings.");
		} catch {
			toast.error("Couldn't turn on alerts. Please try again.");
		}
	};
	return { pushState, toggleAlerts, alertsAvailable: pushState !== "unsupported" && pushState !== "loading" };
};
