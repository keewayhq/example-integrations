import type { AppProps } from "next/app";
import Head from "next/head";
import "../styles/style.css";

export default function App({ Component, pageProps }: AppProps) {
  return (
    <>
      <Head>
        <title>Sample shop | Pay with Keeway</title>
      </Head>
      <Component {...pageProps} />
    </>
  );
}
