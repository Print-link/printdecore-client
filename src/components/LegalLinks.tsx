import { PRIVACY_URL, TERMS_URL } from "../utils/legal";

const link = "font-medium text-ink underline underline-offset-2";

/** Shown wherever an account is made */
export const AccountTerms = () => (
	<p className="mt-4 text-center text-xs text-ink-2">
		By creating an account, you agree to our{" "}
		<a href={TERMS_URL} target="_blank" rel="noopener noreferrer" className={link}>
			Terms of Service
		</a>{" "}
		and{" "}
		<a href={PRIVACY_URL} target="_blank" rel="noopener noreferrer" className={link}>
			Privacy Policy
		</a>
		.
	</p>
);
