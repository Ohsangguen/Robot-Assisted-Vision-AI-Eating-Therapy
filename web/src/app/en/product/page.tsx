import { ProductView } from "@/app/product/ProductView";
import { PAGES, pageMetadata } from "@/content/pages";

export const metadata = pageMetadata(PAGES.en.product.meta, "/product", "en");

export default function ProductPageEn() {
  return <ProductView locale="en" />;
}
