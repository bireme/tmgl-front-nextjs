import GlobalContent from "@/components/GlobalContentPage";
import { withGlobalPages, type GlobalContentProps } from "@/server/pageHierarchy";
import { useMemo, useCallback, useContext, useEffect, useState } from "react";
import { postPageProps, type PostPageProps } from "@/server/wordpress";
import { Container, Flex, Grid, LoadingOverlay } from "@mantine/core";
import { IconPrinter, IconShare } from "@tabler/icons-react";
import {
  countWords,
  decodeHtmlEntities,
  extimateTime,
} from "@/helpers/stringhelper";
import moment, { lang } from "moment";

import { BreadCrumbs } from "@/components/breadcrumbs";
import { GlobalContext } from "@/contexts/globalContext";
import Head from "next/head";
import { Multitabs } from "@/components/multitab";
import { DisclaimerMultitab } from "@/components/multitab/disclaimer";
import { Post } from "@/services/types/posts.dto";
import { PostsApi } from "@/services/posts/PostsApi";
import { RelatedArticlesSection } from "@/components/sections/recomended";
import { ShareModal } from "@/components/share";
import styles from "../../../styles/pages/pages.module.scss";
import { useRouter } from "next/router";

function Content({ initialPost, initialChildren }: PostPageProps) {
  const router = useRouter();
  const {
    query: { slug },
  } = router;
  const { asPath } = router;
  const [post, setPost] = useState<Post>(initialPost);
  const { regionName, setRegionName } = useContext(GlobalContext);
  const pathSegments = useMemo(() => asPath.split("/").filter(Boolean), [asPath]);
  const _api = useMemo(() => new PostsApi(), []);
  const [parent, setParent] = useState<Post>();
  const [openShareModal, setOpenShareModal] = useState(false);
  const [fullUrl, setFullUrl] = useState<string | null>(null);
  const [releatedNumber, setReleatedNumber] = useState(0);

  const getPost = useCallback(
    async (slug: string) => {
      try {
        const _pageApi = new PostsApi(pathSegments[0]);
        const resp = await _pageApi.getPost("pages", slug, undefined);
        setPost(resp[0]);
       
        if (resp[0].parent) {
          const parentResp = await _api.getPostById("pages", resp[0].parent);
          setParent(parentResp[parentResp.length - 1]);
        }
      } catch (error) {
      }
    },
    [_api, pathSegments]
  );

  useEffect(() => {
    setRegionName(pathSegments[0]);
    if (slug) getPost(slug.toString());
  }, [getPost, pathSegments, setRegionName, slug]);

  return (
    <>
      <Head>
        <title>{(post?.title.rendered ? `${post.title.rendered} - ` : '') + 'The WHO Traditional Medicine Global Library'}</title>
      </Head>
      {post ? (
        <>
          <Container mt={80} size={"xl"}>
            <BreadCrumbs
              path={[
                { path: `/${regionName}`, name: "HOME" },
                {
                  path: `/${pathSegments[0]}/content/${slug ? slug.toString() : ""}`,
                  name: slug ? slug.toString().toUpperCase() : "",
                },
              ]}
              blackColor={true}
            />
          </Container>
          <Container mt={40} size={releatedNumber > 0 ? "xl" : "lg"}>
            <Grid>
              <Grid.Col span={releatedNumber > 0 ? 9 : 12} px={20}>
                {parent ? (
                  <p className={styles.CategoryLabel}>
                    {decodeHtmlEntities(parent.title.rendered)}
                  </p>
                ) : (
                  <p className={styles.CategoryLabel}>
                    {decodeHtmlEntities(regionName)}
                  </p>
                )}
                <h1 className={styles.PostTitle}>{post.title.rendered}</h1>
                <div
                  className={styles.PostSubtitle}
                  dangerouslySetInnerHTML={{ __html: post.excerpt.rendered }}
                />
                <div className={styles.PostProps}>
                  <span>
                    {moment(post.date).format("DD MMMM YYYY")} | Reading time:{" "}
                    {extimateTime(countWords(post.content.rendered))} (
                    {countWords(post.content.rendered)} words){" "}
                  </span>
                </div>
                <Flex
                  className={styles.CatAndFunctions}
                  direction={"row"}
                  align={"center"}
                  justify={"space-between"}
                  py={20}
                  mb={10}
                >
                  <div></div>
                  <Flex className={styles.functions} gap={20}>
                    <span
                      onClick={() => {
                        setOpenShareModal(true);
                      }}
                    >
                      <IconShare /> Share
                    </span>
                    <span onClick={() => window.print()}>
                      <IconPrinter /> Print
                    </span>
                  </Flex>
                </Flex>
                {_api.findFeaturedMedia(post, "full") ? (
                  <>
                    <div
                      className={styles.PostFeaturedImage}
                      style={{
                        backgroundImage: `url(${_api.findFeaturedMedia(
                          post,
                          "full"
                        )})`,
                      }}
                    />
                  </>
                ) : (
                  <></>
                )}
                {slug == "privacy-policy-terms-and-conditions-of-use" ? (
                  <><DisclaimerMultitab /></>
                  
                ) : (
                  <div
                    className={styles.PostContent}
                    dangerouslySetInnerHTML={{ __html: post.content.rendered }}
                  />
                )}
                {post.acf?.Itens ? (
                  <>
                    <Multitabs props={post.acf?.Itens} />
                  </>
                ) : (
                  <></>
                )}
              </Grid.Col>
              <Grid.Col span={3} px={20}>
                <RelatedArticlesSection
                  region={regionName}
                  postTypeSlug="pages"
                  limit={99}
                  parent={post.id}
                  callBack={setReleatedNumber}
                />
              </Grid.Col>
            </Grid>
          </Container>
        </>
      ) : (
        <LoadingOverlay visible={true} />
      )}
      <ShareModal
        open={openShareModal}
        setOpen={setOpenShareModal}
        link={fullUrl ? fullUrl : ""}
      />
    </>
  );
}

export const getServerSideProps = withGlobalPages(postPageProps("pages"), "content");

export default function Route(props: GlobalContentProps | PostPageProps) {
  return 'trail' in props ? <GlobalContent {...props} /> : <Content {...props} />;
}
