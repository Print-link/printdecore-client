import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiService, type ApiError } from "../services/api";
import { detachPushOnSignOut } from "../pwa/push";
import { Button, Sheet } from "./ui";

/** What this browser keeps about the customer. The theme and install prompt aren't about them. */
const CUSTOMER_KEYS = ["user", "token", "lastLoginEmail", "printdecore_tray_v2", "printdecore_assistant_v1", "piper_user_location"];
const CHAT_KEYS = "printdecore_agent_conversation";

const forgetCustomer = () => {
	for (const key of Object.keys(localStorage)) {
		if (CUSTOMER_KEYS.includes(key) || key.startsWith(CHAT_KEYS)) localStorage.removeItem(key);
	}
};

/**
 * Says what goes and what stays, then deletes the account at once. The server's
 * side is accountDeletion.ts, and the privacy policy says the same.
 */
export const DeleteAccountSheet = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
	const navigate = useNavigate();
	const [deleting, setDeleting] = useState(false);
	const [error, setError] = useState("");
	const [ordersInProgress, setOrdersInProgress] = useState(false);

	const close = () => {
		if (deleting) return;
		setError("");
		setOrdersInProgress(false);
		onClose();
	};

	const remove = async () => {
		setDeleting(true);
		setError("");
		setOrdersInProgress(false);
		try {
			await apiService.deleteAccount();
		} catch (err) {
			const { status, message } = err as ApiError;
			setOrdersInProgress(status === 409);
			setError(status ? message : "We couldn't reach Printdecore. Check your connection and try again.");
			setDeleting(false);
			return;
		}
		await detachPushOnSignOut();
		forgetCustomer();
		// A fresh page, so nothing of the account is left in memory either
		window.location.replace("/home");
	};

	return (
		<Sheet open={open} onClose={close} title="Delete your account?" label="Delete your account">
			<div className="px-5 pb-5 text-[15px] text-ink-2">
				<p>This happens straight away and can't be undone. We delete:</p>
				<ul className="my-3 list-disc pl-5 space-y-1 text-ink">
					<li>your name, email, phone number and password</li>
					<li>your saved location and notifications</li>
					<li>your chats, messages and written reviews</li>
					<li>the files you uploaded</li>
				</ul>
				<p>We keep order and payment records, and your star ratings, without your name or contact details. Orders in progress need to be completed or cancelled first.</p>
				{error && (
					<div role="alert" className="mt-4 p-3 rounded-xl bg-bad-tint text-bad text-sm font-medium">
						{error}
						{ordersInProgress && (
							<button type="button" onClick={() => navigate("/home/history")} className="tap block mt-1 underline underline-offset-2">
								View orders
							</button>
						)}
					</div>
				)}
				<div className="grid gap-2 mt-5">
					<Button variant="danger" block loading={deleting} onClick={remove}>
						{deleting ? "Deleting…" : "Delete account"}
					</Button>
					<Button variant="secondary" block disabled={deleting} onClick={close}>
						Keep account
					</Button>
				</div>
			</div>
		</Sheet>
	);
};
