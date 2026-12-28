import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CaretRight, MagnifyingGlass } from "@phosphor-icons/react";
import { ActiveOrdersStrip } from "../components/order/ActiveOrdersStrip";
import { InstallBanner } from "../components/pwa/InstallBanner";
import { PromoCarousel } from "../components/banners/PromoCarousel";
import { useGeolocation } from "../hooks/useGeolocation";
import { useCategories } from "../hooks/useCategories";
import { useMarketplaceVendors } from "../hooks/useMarketplace";
import { searchServices } from "../services/serviceSearchApi";
import { HorizontalScrollSection } from "../components/HorizontalScrollSection";
import { VendorCard } from "../components/marketplace/VendorCard";
import { CategoryCircle, CustomQuoteBanner, ProductGrid, ProductGridSkeleton } from "../components/catalogue/Marketplace";
import { categoryImages, tileFromSearch } from "../components/catalogue/productTiles";
import { Field, SectionHeader, Skeleton } from "../components/ui";

/** The storefront: search, offers, categories, best sellers and shops near the customer */
export const Home = () => {
	const navigate = useNavigate();
	const [search, setSearch] = useState("");
	const { userLocation } = useGeolocation();
	const { data: categories = [], isLoading: categoriesLoading } = useCategories();
	const { data: shops = [] } = useMarketplaceVendors(userLocation);
	const { data: popular = [], isLoading: productsLoading } = useQuery({
		queryKey: ["productSearch", ""],
		queryFn: () => searchServices({ limit: 30, withShops: true }),
	});
	const images = categoryImages(categories);
	const products = popular.map((p) => tileFromSearch(p, images));
	// Shops customers have rated, best first; a row only when there's something to compare
	const topRated = shops
		.filter((s) => s.rating.count > 0 && s.isOpenNow !== false)
		.sort((a, b) => b.rating.average - a.rating.average || b.rating.count - a.rating.count)
		.slice(0, 10)
		// Here by rating, not because they paid: no sponsored label
		.map((s) => ({ ...s, sponsored: undefined, placementId: undefined }));

	return (
		// The offers arrive after the rest: without this the browser scrolls past them to keep its place
		<div className="w-full max-w-5xl mx-auto [overflow-anchor:none]">
			{/* Search comes first and stays on screen: it sticks under the app header
			    (which itself clears the iPhone notch) while the page scrolls under it */}
			<div className="sticky top-under-header z-20 -mx-4 sm:-mx-6 lg:-mx-8 -mt-4 md:-mt-6 mb-4 px-4 sm:px-6 lg:px-8 py-3 bg-page">
				<form
					onSubmit={(e) => {
						e.preventDefault();
						if (search.trim()) navigate(`/home/search?q=${encodeURIComponent(search.trim())}`);
					}}
				>
					<Field
						type="search"
						value={search}
						onChange={(e) => setSearch(e.target.value)}
						placeholder="Search products and shops"
						aria-label="Search products and shops"
						leading={<MagnifyingGlass size={18} />}
					/>
				</form>
			</div>

			<PromoCarousel />
			<ActiveOrdersStrip />
			<InstallBanner />

			{(categoriesLoading || categories.length > 0) && (
				<HorizontalScrollSection title="Shop by category" showAllLink="/home/categories">
					{categoriesLoading
						? Array.from({ length: 6 }, (_, i) => (
								<span key={i} className="shrink-0 w-[76px] flex flex-col items-center gap-1.5">
									<Skeleton className="w-16 h-16 rounded-full" />
									<Skeleton className="h-3 w-12" />
								</span>
							))
						: categories.map((c) => <CategoryCircle key={c.id} category={c} />)}
				</HorizontalScrollSection>
			)}

			<section className="mb-8">
				<SectionHeader
					title="Best sellers"
					action={<>See all <CaretRight size={14} weight="bold" /></>}
					onAction={() => navigate("/home/search")}
					className="mb-3"
				/>
				{productsLoading ? <ProductGridSkeleton count={4} /> : <ProductGrid products={products.slice(0, 8)} />}
			</section>

			<CustomQuoteBanner className="mb-8" />

			{shops.length > 0 && (
				<HorizontalScrollSection title={userLocation ? "Shops near you" : "Print shops"} showAllLink="/home/shops">
					{shops.slice(0, 10).map((shop) => (
						<VendorCard key={shop.id} vendor={shop} compact onClick={() => navigate(`/home/shops/${shop.id}`)} />
					))}
				</HorizontalScrollSection>
			)}

			{products.length > 8 && (
				<section className="mb-8">
					<SectionHeader title="More to explore" className="mb-3" />
					<ProductGrid products={products.slice(8, 20)} />
				</section>
			)}

			{topRated.length >= 2 && (
				<HorizontalScrollSection title="Top-rated shops" showAllLink="/home/shops">
					{topRated.map((shop) => (
						<VendorCard key={shop.id} vendor={shop} compact onClick={() => navigate(`/home/shops/${shop.id}`)} />
					))}
				</HorizontalScrollSection>
			)}
		</div>
	);
};
