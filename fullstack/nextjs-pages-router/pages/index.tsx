import type { InferGetServerSidePropsType } from "next";
import { Storefront } from "@/components/Storefront";
import { products } from "@/lib/shop";

export const getServerSideProps = async () => ({ props: { products } });

export default function Page({ products }: InferGetServerSidePropsType<typeof getServerSideProps>) {
  return <Storefront products={products} />;
}
