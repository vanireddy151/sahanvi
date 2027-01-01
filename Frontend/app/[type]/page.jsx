import { allMenuItems } from "../data/navigation";
export { default, generateMetadata } from "../collection/[type]/page";

export const revalidate = 60;

export function generateStaticParams() {
  return allMenuItems.map((type) => ({ type }));
}
