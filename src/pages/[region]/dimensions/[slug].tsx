import GlobalContent from "@/components/GlobalContentPage";
import { withGlobalPages, type GlobalContentProps } from "@/server/pageHierarchy";
import { postPageProps, type PostPageProps } from "@/server/wordpress";
import { Container, Grid, LoadingOverlay } from "@mantine/core";
import {
  RecomendedArticlesSection,
  RelatedArticlesSection,
} from "@/components/sections/recomended";
import { useCallback, useContext, useEffect, useState } from "react";

import { GlobalContext } from "@/contexts/globalContext";
import Head from "next/head";
import { HeroHeader } from "@/components/sections/hero";
import { Post } from "@/services/types/posts.dto";
import { PostsApi } from "@/services/posts/PostsApi";
import { RelatedVideosSection } from "@/components/videos";
import { decodeHtmlEntities } from "@/helpers/stringhelper";
import styles from "../../../styles/pages/pages.module.scss";
import { useRouter } from "next/router";

function Dimensions({ initialPost, initialChildren }: PostPageProps) {
  const router = useRouter();
  const {
    query: { slug, region },
  } = router;
  const post = initialPost;

  const { globalConfig } = useContext(GlobalContext);
  const [releatedNumber, setReleatedNumber] = useState(0);

  const _api = new PostsApi();
  return (
    <>
      <Head>
        <title>{(post?.title.rendered ? `${decodeHtmlEntities(post.title.rendered)} - ` : '') + 'The WHO Traditional Medicine Global Library'}</title>
      </Head>
      {post ? (
        <>
          <HeroHeader
            post={post}
            path={[
              { path: `/${region}`, name: "HOME" },
              { path: "/dimensions", name: "TM Dimensions" },
              {
                path: `/${region}/dimensions/${post.slug}`,
                name: decodeHtmlEntities(post.title.rendered),
              },
            ]}
            type="TM Dimensions"
          />
          <Container py={100} size={"xl"}>
            <Grid>
              <Grid.Col
                span={{ base: 12, md: releatedNumber > 0 ? 8 : 12 }}
                p={40}
              >
                <div
                  className={styles.PostContent}
                  dangerouslySetInnerHTML={{ __html: post.content.rendered }}
                />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 4 }} p={40}>
                {releatedNumber > 0 ? (
                  <h3 className={styles.PostPageSubtitle}>
                    {globalConfig?.acf.aside_tab_title}
                  </h3>
                ) : (
                  <></>
                )}

                <RelatedArticlesSection
                  callBack={setReleatedNumber}
                  postTypeSlug="dimensions"
                  limit={4}
                  parent={post.id}
                />
              </Grid.Col>
            </Grid>
          </Container>
          {/* <RelatedVideosSection />
          <RecomendedArticlesSection callBack={setReleatedNumber} limit={3} /> */}
        </>
      ) : (
        <LoadingOverlay visible={true} />
      )}
    </>
  );
}

export const getServerSideProps = withGlobalPages(postPageProps("dimensions"), "dimensions");

export default function Route(props: GlobalContentProps | PostPageProps) {
  return 'trail' in props ? <GlobalContent {...props} /> : <Dimensions {...props} />;
}
