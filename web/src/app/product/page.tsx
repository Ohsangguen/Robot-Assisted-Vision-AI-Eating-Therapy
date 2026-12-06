import { PAGES, pageMetadata } from "@/content/pages";
import { ProductView } from "./ProductView";

export const metadata = pageMetadata(PAGES.ko.product.meta, "/product", "ko");

export default function ProductPage() {
  return <ProductView locale="ko" />;
}
