import { useMemo, useContext, useEffect, useState } from "react";
import type { GlobalContentProps } from "@/server/pageHierarchy";
import PortalPage from "@/pages/portal/[slug]";
import { BreadCrumbs } from "@/components/breadcrumbs";
import { Container, Flex, Grid, LoadingOverlay } from "@mantine/core";
import { IconPrinter, IconShare } from "@tabler/icons-react";
import {
  countWords,
  decodeHtmlEntities,
  extimateTime,
} from "@/helpers/stringhelper";

import { GlobalContext } from "@/contexts/globalContext";
import Head from "next/head";
import { Multitabs } from "@/components/multitab";
import { PostsApi } from "@/services/posts/PostsApi";
import { RelatedArticlesSection } from "@/components/sections/recomended";
import { ShareModal } from "@/components/share";
import moment from "moment";
import styles from "@/styles/pages/pages.module.scss";
import { useRouter } from "next/router";

export default function Content({ initialPost: post, trail, builder }: GlobalContentProps) {
  const { setRegionName, setCountryName } = useContext(GlobalContext);
  const router = useRouter();
  const api = useMemo(() => new PostsApi(), []);
  const [openShareModal, setOpenShareModal] = useState(false);
  const [releatedNumber, setReleatedNumber] = useState(0);
  const breadcrumbsPath = [{ path: '/', name: 'HOME' }, ...trail];
  useEffect(() => {
    setRegionName('');
    setCountryName('');
  }, [setRegionName, setCountryName]);
  if (builder) return <PortalPage {...builder} />;

  return (
    <>
      <Head>
        <title>{(post?.title.rendered ? `${post.title.rendered} - ` : '') + 'The WHO Traditional Medicine Global Library'}</title>
      </Head>
      {post ? (
        <>
          <Container mt={80} size={"xl"}>
            {breadcrumbsPath ? (
              <BreadCrumbs path={breadcrumbsPath} blackColor={true} />
            ) : (
              <></>
            )}
          </Container>
          <Container mt={40} size={releatedNumber > 0 ? "xl" : "lg"}>
            <Grid>
              <Grid.Col span={releatedNumber > 0 ? 9 : 12} px={20}>
                <p className={styles.CategoryLabel}>
                  {decodeHtmlEntities(
                    trail.length > 1 ? trail[trail.length - 2].name : ""
                  )}
                </p>
                <h1 className={styles.PostTitle}>{post.title.rendered}</h1>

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
                {api.findFeaturedMedia(post, "full") ? (
                  <>
                    <div
                      className={styles.PostFeaturedImage}
                      style={{
                        backgroundImage: `url(${api.findFeaturedMedia(
                          post,
                          "full"
                        )})`,
                      }}
                    />
                  </>
                ) : (
                  <></>
                )}
                  <div
                    className={styles.PostContent}
                    dangerouslySetInnerHTML={{ __html: post.content.rendered }}
                  />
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
        link={typeof window === "undefined" ? router.asPath : window.location.href}
      />
    </>
  );
}

