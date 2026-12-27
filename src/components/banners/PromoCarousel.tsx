import { useNavigate } from "react-router-dom";
import { ArrowRight } from "@phosphor-icons/react";
import { usePromoBanners } from "../../hooks/usePromoBanners";
import type { PromoBanner } from "../../services/promoBannerApi";

const isAppPath = (link: string) => link.startsWith("/") && !link.startsWith("//");

/** Black or white, whichever reads better on the panel's colour */
const inkOn = (hex: string) => {
	const [r, g, b] = [1, 3, 5].map((i) => {
		const c = parseInt(hex.slice(i, i + 2), 16) / 255;
		return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#121212" : "#ffffff";
};

/** A short offer ("20% off banners") is set as large as it fits; longer lines step down */
const headlineSize = (text: string, large: boolean) => {
	const step = text.length <= 20 ? 0 : text.length <= 38 ? 1 : 2;
	return ["text-[min(32px,8.4vw)]", "text-[min(26px,6.8vw)]", "text-[min(21px,5.6vw)]"][step] + " " + (large ? ["md:text-[64px]", "md:text-[52px]", "md:text-[40px]"] : ["md:text-[40px]", "md:text-[32px]", "md:text-[26px]"])[step];
};

/** One wide card, set like a printed flyer: a flat panel of colour with the offer, and the photo beside it */
const PromoCard = ({ banner, onOpen, only }: { banner: PromoBanner; onOpen: () => void; only: boolean }) => {
	const ink = inkOn(banner.backgroundColor);
	return (
		<button
			type="button"
			onClick={onOpen}
			aria-label={[banner.headline, banner.subline].filter(Boolean).join(". ")}
			className={`group tap snap-start shrink-0 flex overflow-hidden rounded-2xl text-left min-h-[200px] ${only ? "w-full md:min-h-[320px]" : "w-[88vw] max-w-[520px] md:min-h-[260px]"}`}
			style={{ backgroundColor: banner.backgroundColor, color: ink }}
		>
			<span className={`flex flex-1 min-w-0 flex-col p-5 ${only ? "md:p-9" : "md:p-7"}`}>
				<span className={`block pb-[0.14em] font-extrabold leading-[1.02] tracking-[-0.035em] text-balance wrap-break-word line-clamp-4 ${headlineSize(banner.headline, only)}`}>{banner.headline}</span>
				{banner.subline && <span className={`block mt-1.5 text-sm leading-snug font-medium line-clamp-3 ${only ? "md:mt-3 md:text-lg" : "md:text-base"}`}>{banner.subline}</span>}
				<span aria-hidden className="mt-auto pt-4">
					<span className="grid place-items-center w-9 h-9 md:w-11 md:h-11 rounded-full" style={{ backgroundColor: ink, color: banner.backgroundColor }}>
						<ArrowRight size={18} weight="bold" className="transition-transform motion-safe:group-hover:translate-x-0.5" />
					</span>
				</span>
			</span>
			{banner.imageUrl && (
				<span className={`relative shrink-0 w-[44%] ${only ? "md:w-1/2" : ""}`}>
					<img src={banner.imageUrl} alt="" className="absolute inset-0 w-full h-full object-cover" />
				</span>
			)}
		</button>
	);
};

/**
 * Promo banners from the admin dashboard, in their own sideways row on Home.
 * Nothing shows when there are none live. App paths open in the app; other
 * links open in a new tab.
 */
export const PromoCarousel = () => {
	const navigate = useNavigate();
	const { data: banners = [] } = usePromoBanners();
	if (banners.length === 0) return null;

	const open = (link: string) => {
		if (isAppPath(link)) navigate(link);
		else window.open(link, "_blank", "noopener,noreferrer");
	};

	return (
		<section className="mb-7" aria-label="Offers">
			<div className="-mx-4 px-4 sm:mx-0 sm:px-0 flex gap-3 overflow-x-auto hide-scrollbar snap-x snap-mandatory scroll-px-4 sm:scroll-px-0">
				{banners.map((b) => (
					<PromoCard key={b.id} banner={b} only={banners.length === 1} onOpen={() => open(b.linkUrl)} />
				))}
			</div>
		</section>
	);
};
