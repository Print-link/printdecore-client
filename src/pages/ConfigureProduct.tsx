import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { EmptyState, Skeleton } from "../components/ui";
import { ProductLoader } from "../components/order/ProductLoader";
import { getServiceTemplateOrderDetails } from "../services/orderApi";
import { useCategories } from "../hooks/useCategories";

/** One of Printdecore's products: photos, price and options, added to the cart */
export const ConfigureProduct = () => {
	const { serviceTemplateId } = useParams<{ serviceTemplateId: string }>();
	const navigate = useNavigate();
	const { data: service, isLoading, isError } = useQuery({
		queryKey: ["serviceOrderDetails", serviceTemplateId],
		queryFn: () => getServiceTemplateOrderDetails(serviceTemplateId!),
		enabled: !!serviceTemplateId,
	});
	const { data: categories = [] } = useCategories();
	const fallbackImage = categories.find((c) => c.id === service?.categoryId)?.imageUrl;

	return (
		<div className="w-full max-w-2xl mx-auto">
			{isLoading && (
				<>
					<Skeleton className="-mx-4 -mt-4 sm:mx-0 sm:mt-0 aspect-[4/3] rounded-none sm:rounded-xl" />
					<Skeleton className="h-7 w-2/3 mt-4" />
					<Skeleton className="h-5 w-1/3 mt-2" />
				</>
			)}
			{isError && <EmptyState title="Not available right now" body="This product can't be ordered at the moment." />}
			{service && (
				<ProductLoader
					service={service}
					onAdded={() => navigate("/home/tray")}
					hero={{ seller: "Printed by a verified Printdecore partner near you", fallbackImage }}
				/>
			)}
		</div>
	);
};
