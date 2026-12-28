import type { ServiceSearchResult, ShoppingCategory } from "../../services/serviceSearchApi";
import type { VendorService } from "../../services/marketplaceApi";

/** What a product card shows, whichever API the product came from */
export type ProductTile = {
	id: string;
	name: string;
	imageUrl?: string;
	subtitle?: string;
	/** The shop that sells it, when it's that shop's own product */
	shopName?: string;
	price?: number;
	quoteOnly?: boolean;
	bestSeller?: boolean;
	href: string;
};

/** Category pictures by id, for products that don't have their own */
export const categoryImages = (categories: ShoppingCategory[]) => new Map(categories.map((c) => [c.id, c.imageUrl]));

export const tileFromSearch = (r: ServiceSearchResult, images: Map<string, string | undefined>): ProductTile => ({
	id: r.serviceTemplateId,
	name: r.name,
	imageUrl: images.get(r.categoryId),
	subtitle: r.subCategoryName || r.categoryName,
	price: r.startingPrice,
	quoteOnly: r.quoteOnRequest,
	bestSeller: r.popular,
	shopName: r.shop?.name,
	href: r.shop && r.agentServiceId ? `/home/shops/${r.shop.id}/products/${r.agentServiceId}` : `/home/product/${r.serviceTemplateId}`,
});

export const tileFromShopService = (s: VendorService, shopId: string, fallbackImage?: string): ProductTile => ({
	id: s.agentServiceId,
	name: s.name,
	imageUrl: fallbackImage,
	subtitle: s.subCategory?.name ?? s.category?.name,
	price: s.startingPrice,
	href: `/home/shops/${shopId}/products/${s.agentServiceId}`,
});

