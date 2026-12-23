import Content from "@/components/GlobalContentPage";
import { withGlobalPages, type GlobalContentProps } from "@/server/pageHierarchy";
import type { GetServerSideProps } from "next";
import { publishedPosts, publishedRegions } from "@/server/wordpress";

const regionalProps: GetServerSideProps = async ({ params }) => {
  const segments = params?.customRoute;
  const region = params?.region;
  if (!Array.isArray(segments) || typeof region !== "string") return { notFound: true };
  const slug = segments[segments.length - 1];
  const prefix = region;
  const posts = await publishedPosts("pages", prefix, { slug });
  if (!posts[0]) return { notFound: true };
  return {
    redirect: {
      destination: `${prefix ? `/${prefix}` : ""}/content/${encodeURIComponent(posts[0].slug)}`,
      permanent: true,
    },
  };
};

function LegacyContentRoute() { return null; }

export const getServerSideProps = withGlobalPages(regionalProps);

export default function Route(props: GlobalContentProps | {}) {
  return 'trail' in props ? <Content {...props} /> : <LegacyContentRoute />;
}
