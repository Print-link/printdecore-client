import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { EmptyState, Field, SectionHeader } from "../components/ui";
import { useCategories } from "../hooks/useCategories";
import { CustomQuoteBanner, ProductGrid, ProductGridSkeleton } from "../components/catalogue/Marketplace";
import { categoryImages, tileFromSearch } from "../components/catalogue/productTiles";
import { VendorCard } from "../components/marketplace/VendorCard";
import { useGeolocation } from "../hooks/useGeolocation";
import { useMarketplaceVendors } from "../hooks/useMarketplace";
import { searchServices } from "../services/serviceSearchApi";

/** Search Printdecore's products and the shops that print them */
export const Search = () => {
	const navigate = useNavigate();
	const [params, setParams] = useSearchParams();
	const q = params.get("q") ?? "";
	const [text, setText] = useState(q);
	const { userLocation } = useGeolocation();
	useEffect(() => setText(q), [q]);

	const { data: products = [], isLoading } = useQuery({
		queryKey: ["productSearch", q],
		queryFn: () => searchServices({ q: q || undefined, limit: 30, withShops: true }),
	});
	const { data: shops = [] } = useMarketplaceVendors(userLocation, q || undefined);
	const { data: categories = [] } = useCategories();
	const images = categoryImages(categories);

	return (
		<div className="w-full max-w-5xl mx-auto">
			<form
				onSubmit={(e) => {
					e.preventDefault();
					setParams(text.trim() ? { q: text.trim() } : {});
				}}
				className="mb-6"
			>
				<Field
					type="search"
					autoFocus
					value={text}
					onChange={(e) => setText(e.target.value)}
					placeholder="Search products and shops"
					aria-label="Search"
					leading={<MagnifyingGlass size={18} />}
				/>
			</form>

			<SectionHeader
				title={q ? `Results for “${q}”` : "Best sellers"}
				sub={!isLoading && products.length > 0 ? `${products.length} product${products.length === 1 ? "" : "s"}` : undefined}
				className="mb-3"
			/>
			{isLoading ? (
				<ProductGridSkeleton count={8} />
			) : products.length === 0 ? (
				<>
					<EmptyState icon={<MagnifyingGlass size={26} />} title="No products match yet" body="Try another word, or request a quote for it." />
					<CustomQuoteBanner className="mb-8" />
				</>
			) : (
				<div className="mb-8">
					<ProductGrid products={products.map((p) => tileFromSearch(p, images))} />
				</div>
			)}

			{shops.length > 0 && (
				<section className="mt-8">
					<SectionHeader title={q ? "Shops that print it" : "Shops near you"} className="mb-3" />
					<div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-3 gap-y-5">
						{shops.map((s) => (
							<VendorCard key={s.id} vendor={s} onClick={() => navigate(`/home/shops/${s.id}`)} />
						))}
					</div>
				</section>
			)}

			{products.length > 0 && !isLoading && <CustomQuoteBanner className="mt-8" />}
		</div>
	);
};
