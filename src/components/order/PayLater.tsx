import { ShieldCheck } from "@phosphor-icons/react";

/** At checkout: nothing is charged yet, and when it will be */
export const PayLater = ({ text, className = "" }: { text: string; className?: string }) => (
	<div className={`flex items-start gap-3 rounded-xl bg-ok-tint p-3 ${className}`}>
		<ShieldCheck size={20} weight="fill" className="mt-0.5 shrink-0 text-ok" />
		<div className="min-w-0">
			<p className="text-sm font-semibold text-ink">You won't be charged yet</p>
			<p className="mt-0.5 text-sm text-ink-2">{text}</p>
		</div>
	</div>
);
