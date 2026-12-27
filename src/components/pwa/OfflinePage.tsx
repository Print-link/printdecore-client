import { useEffect, useRef, useState } from "react";
import { onlineManager } from "@tanstack/react-query";
import { WifiSlash } from "@phosphor-icons/react";
import { useOnline } from "../../hooks/useOnline";
import { BASE_URL } from "../../services/orderApi";
import { Button } from "../ui";

/** Moving between Wi-Fi and mobile data drops out for a moment: not worth a page */
const DELAY = 1500;

/**
 * Covers everything while there's no internet. The page stays as it was
 * underneath, so nothing the customer filled in is lost.
 */
export const OfflinePage = () => {
	const online = useOnline();
	const [show, setShow] = useState(false);

	useEffect(() => {
		if (online) return;
		const timer = setTimeout(() => setShow(true), DELAY);
		return () => {
			clearTimeout(timer);
			setShow(false);
		};
	}, [online]);

	return show ? <Page /> : null;
};

const Page = () => {
	// The browser's own modal dialog: above every sheet and pop-up, with nothing behind it reachable
	const dialog = useRef<HTMLDialogElement>(null);
	const [checking, setChecking] = useState(false);
	useEffect(() => {
		const el = dialog.current;
		if (el && !el.open) el.showModal();
		return () => el?.close();
	}, []);

	const tryAgain = async () => {
		setChecking(true);
		const [reached] = await Promise.all([
			// Any answer means we're back, whatever the browser says
			fetch(BASE_URL, { method: "HEAD", mode: "no-cors", cache: "no-store", signal: AbortSignal.timeout(6000) }).then(
				() => true,
				() => false,
			),
			new Promise((r) => setTimeout(r, 700)),
		]);
		setChecking(false);
		if (reached) onlineManager.setOnline(true);
	};

	return (
		<dialog
			ref={dialog}
			aria-labelledby="offline-title"
			aria-describedby="offline-body"
			// Escape doesn't bring the internet back
			onKeyDown={(e) => e.key === "Escape" && e.preventDefault()}
			onCancel={(e) => e.preventDefault()}
			className="m-0 h-dvh w-screen max-h-none max-w-none overflow-y-auto border-0 bg-page p-0 text-ink"
		>
			<div className="mx-auto flex min-h-full max-w-sm flex-col items-center justify-center px-6 py-12 text-center">
				<WifiSlash size={64} className="mb-6 text-ink-2" aria-hidden />
				<h1 id="offline-title" className="text-2xl font-bold">No internet connection</h1>
				<p id="offline-body" className="mt-2 text-ink-2">Check your Wi-Fi or mobile data. You'll carry on where you left off.</p>
				<Button block className="mt-8" loading={checking} onClick={tryAgain}>Try again</Button>
			</div>
		</dialog>
	);
};
