import { useId, useState } from "react";
import { Tag } from "@phosphor-icons/react";
import { money } from "../../services/pricingApi";
import { Button } from "../ui";

interface DiscountCodeProps {
	/** The code in use, with what it takes off */
	discount?: { code: string; amount: number };
	/** Why a code they added earlier was removed */
	notice?: string;
	/** Why the last code didn't work, when the page keeps track of it */
	error?: string;
	checking?: boolean;
	disabled?: boolean;
	onApply: (code: string) => Promise<void>;
	onRemove: () => Promise<void>;
	className?: string;
}

/** Enter a discount code, or see the one in use and take it off. */
export const DiscountCode = ({ discount, notice, error, checking, disabled, onApply, onRemove, className }: DiscountCodeProps) => {
	const id = useId();
	const [open, setOpen] = useState(false);
	const [value, setValue] = useState("");
	const [busy, setBusy] = useState(false);
	const [failed, setFailed] = useState("");

	const run = async (action: () => Promise<void>) => {
		setBusy(true);
		setFailed("");
		try {
			await action();
		} catch (err) {
			setFailed(err instanceof Error ? err.message : "Please try again.");
		} finally {
			setBusy(false);
		}
	};

	const problem = failed || error;

	if (discount) {
		return (
			<div className={className}>
				<div className="flex items-center gap-3 rounded-xl bg-fill pl-3 pr-1 py-1">
					<Tag size={18} className="shrink-0 text-ink-2" />
					<p className="num flex-1 min-w-0 text-sm text-ink break-words">
						<span className="font-semibold">{discount.code}</span> <span className="whitespace-nowrap">{money(discount.amount)} off</span>
					</p>
					<Button
						variant="ghost"
						size="md"
						disabled={disabled}
						loading={busy}
						onClick={() =>
							run(async () => {
								await onRemove();
								setValue("");
								setOpen(false);
							})
						}
					>
						Remove
					</Button>
				</div>
				{failed && (
					<p role="alert" className="mt-1.5 text-sm text-bad">
						{failed}
					</p>
				)}
			</div>
		);
	}

	return (
		<div className={className}>
			{notice && (
				<p role="status" className="mb-2 text-sm text-ink">
					{notice}
				</p>
			)}
			{!open ? (
				<button type="button" disabled={disabled} onClick={() => setOpen(true)} className="tap inline-flex items-center gap-2 min-h-11 text-sm font-semibold text-ink">
					<Tag size={18} /> Add discount code
				</button>
			) : (
				<form
					onSubmit={(e) => {
						e.preventDefault();
						if (value.trim()) run(() => onApply(value.trim().toUpperCase()));
					}}
				>
					<label htmlFor={id} className="block mb-1.5 text-sm text-ink-2">
						Discount code
					</label>
					<div className="flex gap-2">
						<input
							id={id}
							autoFocus
							value={value}
							onChange={(e) => {
								setValue(e.target.value);
								setFailed("");
							}}
							maxLength={50}
							autoCapitalize="characters"
							autoComplete="off"
							autoCorrect="off"
							spellCheck={false}
							aria-invalid={!!problem}
							aria-describedby={problem ? `${id}-error` : undefined}
							className="flex-1 min-w-0 h-12 px-3 text-base uppercase bg-fill border border-transparent rounded-xl text-ink focus:outline-none focus:border-ink"
						/>
						<Button type="submit" variant="secondary" disabled={disabled || !value.trim()} loading={busy || checking}>
							Apply
						</Button>
					</div>
					{problem && !busy && !checking && (
						<p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-bad">
							{problem}
						</p>
					)}
				</form>
			)}
		</div>
	);
};
