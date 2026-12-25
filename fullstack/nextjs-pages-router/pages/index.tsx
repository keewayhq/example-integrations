import type { InferGetServerSidePropsType } from "next";
import { Storefront } from "@/components/Storefront";
import { products } from "@/lib/shop";

export const getServerSideProps = async () => ({ props: { publishableKey: process.env.KEEWAY_PUBLISHABLE_KEY!, products } });

export default function Page(props: InferGetServerSidePropsType<typeof getServerSideProps>) {
  return <Storefront {...props} />;
}
