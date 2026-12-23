import Content from "@/components/GlobalContentPage";
import { withGlobalPages, type GlobalContentProps } from "@/server/pageHierarchy";
import { postDescription } from "@/helpers/description";
import type { GetServerSideProps } from "next";
import { publishedPosts, publishedRegions } from "@/server/wordpress";
import { Button, Center, Container, Flex } from "@mantine/core";
import { useCallback, useContext, useEffect, useState } from "react";

import { AcfImageArray } from "@/services/types/featuredStoriesAcf";
import { DimensionsSection } from "@/components/sections";
import { EventsSection } from "@/components/sections/events";
import { FixedRelatedVideosSection } from "@/components/videos";
import { GlobalContext } from "@/contexts/globalContext";
import Head from "next/head";
import { HeroSlider } from "@/components/slider";
import { HomeAcf } from "@/services/types/homeAcf.dto";
import { IconArrowRight } from "@tabler/icons-react";
import { ImageSection } from "@/components/video";
import { NewsSection } from "@/components/sections/news";
import { NewsletterSection } from "@/components/sections/newsletter";
import { PagesApi } from "@/services/pages/PagesApi";
import { RegionalCountries } from "@/components/sections/countries";
import { SearchForm } from "@/components/forms/search";
import { StoriesSection } from "@/components/sections/stories";
import { TrendingSlider } from "@/components/rss/slider";
import styles from "../../styles/pages/home.module.scss";
import { url } from "inspector";
import { useRouter } from "next/router";
import { capitalizeFirstLetter } from "@/helpers/stringhelper";

function RegionHome({ initialAcf }: { initialAcf: HomeAcf }) {
  const router = useRouter();
  const { setRegionName } = useContext(GlobalContext);
  const { globalConfig } = useContext(GlobalContext);
  const [sliderImages, setSliderImages] = useState<Array<AcfImageArray>>(initialAcf.search?.slider_images || []);
  const [acf, setAcf] = useState<HomeAcf>(initialAcf);
  const {
    query: { region },
  } = router;
  const isEmro = region?.toString().toLowerCase() === "emro";
  const [hasEvents, setHasEvents] = useState(false);

  useEffect(() => { setRegionName(region?.toString() || ""); }, [region, setRegionName]);

  return (
    <div style={{ overflowX: "hidden" }}>
      <Head>
        <title>{(region ? `${region.toString().toUpperCase()} - ` : '') + 'The WHO Traditional Medicine Global Library'}</title>
      </Head>
      <div className={styles.HeroSearch}>
        {sliderImages ? <HeroSlider images={sliderImages} /> : <></>}
        <div className={styles.FullContainer}>
          <Container size={"xl"}>
            <SearchForm
              title={acf?.search.title ? acf?.search.title : ""}
              subtitle={acf?.search.subtitle ? acf.search.subtitle : ""}
            />
          </Container>
        </div>
      </div>
      <div>
        {acf ? (
          <>
            <RegionalCountries acf={acf} region={region?.toString() || ""} />
            {acf?.resources?.length > 0 ? (
              <ImageSection>
                <Container
                  size={"xl"}
                  py={"5%"}
                  className={styles.TraditionalMedicine}
                >
                  <h2>{acf?.region_resources_title}</h2>
                  <Center m={0} p={0}>
                    <h3>{acf?.region_resources_subtitle}</h3>
                  </Center>

                  <DimensionsSection
                    items={acf?.resources.map((item) => {
                      return {
                        icon: item.icon,
                        url: item.url.replace(
                          region ? region.toString() : "",
                          ""
                        ),
                        title: item.title,
                      };
                    })}
                  />
                </Container>
              </ImageSection>
            ) : (
              <></>
            )}
            {acf.collaboration_network_items?.length > 0 && (
              <div className={styles.CollaborationNetworkContainer}>
                <Container size={"xl"} py={20}>
                  <Center>
                    <h2>Collaboration Network</h2>
                  </Center>
                  <Flex
                    gap={30}
                    align={"center"}
                    justify={"center"}
                    direction={{ base: "column", sm: "column", md: "row" }}
                  >
                    {acf?.collaboration_network_items?.length > 0 &&
                      acf?.collaboration_network_items.map((item, index) => (
                        <a
                          style={{ textDecoration: "none", color: "black" }}
                          key={index}
                          href={item.description}
                          target={"_blank"}
                        >
                          <div
                            key={index}
                            className={styles.CollaborationNetworkItemContainer}
                          >
                            <div
                              style={{ backgroundImage: `url('${item.url}')` }}
                              className={styles.CollaborationNetworkItem}
                            ></div>
                            <p>{item.title}</p>
                          </div>
                        </a>
                      ))}
                  </Flex>
                </Container>
              </div>
            )}

            <div
              className={`${styles.TrandingAndFeatured} ${
                isEmro ? styles.EmroEventsLayout : ""
              }`}
            >
              <Container
                size={"xl"}
                mt={80}
                className={styles.TrandingAndFeaturedContainer}
              >
                <h2 className={styles.TitleWithIcon}>
                  {capitalizeFirstLetter("Recent Literature Review")}
                </h2>
                <div className={styles.TrendingText}>
                  <p>{acf?.text_trending_topics}</p>
                </div>
                <TrendingSlider />
              </Container>
              <Container size={"xl"}>
                {globalConfig && region && (
                  <StoriesSection
                    region={region.toString()}
                    fetchOptions={{ tagId: globalConfig.acf.thematic_page_tag, excludeTag: true }}
                  />
                )}
                {hasEvents && <h2 className={styles.TitleWithIcon}>{capitalizeFirstLetter("Events")}</h2>}
              </Container>
            </div>
            {globalConfig?.acf.thematic_page_tag && region && (
              <EventsSection region={region.toString()} onAvailabilityChange={setHasEvents} excludedTagIds={[globalConfig?.acf.thematic_page_tag ? globalConfig?.acf.thematic_page_tag : 0]} />
            )}
            <div className={styles.NewsContainer}>
              {globalConfig && region && (
                <NewsSection
                  excludedTagIds={[globalConfig.acf.thematic_page_tag || 0]}
                  region={region.toString()}
                  title={
                    ["amro", "americas"].includes(region.toString().toLowerCase())
                      ? "News from PAHO"
                      : "News from WHO"
                  }
                />
              )}
            </div>
            {acf?.manual_media && acf.manual_media.length > 0 ? (
              <div style={{ float: "left", width: "100%" }}>
                <FixedRelatedVideosSection
                  items={acf.manual_media.map((item) => {
                    return {
                      title: item.title,
                      href: item.url,
                      thumbnail: item.image,
                    };
                  })}
                />
                <Container mt={-40} pt={0} mb={40} size={"xl"}>
                {acf.more_media_url && (
                    <Flex
                      mt={25}
                      gap={10}
                      align={"center"}
                      onClick={() => {
                        window.open(acf.more_media_url, "self");
                      }}
                      component="a"
                      style={{ cursor: "pointer" }}
                    >
                       See More
                      <Button size={"xs"} p={5}>
                        <IconArrowRight stroke={1} />
                      </Button>
                    </Flex>
                  )}
                </Container>
              </div>
              
            ) : (
              <></>
            )}
            <div className={styles.RegionalNewsletter}>
              <NewsletterSection />
            </div>
          </>
        ) : (
          <></>
        )}
      </div>
    </div>
  );
}

const regionalProps: GetServerSideProps = async ({ params }) => {
  const region = params?.region;
  if (typeof region !== "string") return { notFound: true };
  const regions = await publishedRegions();
  if (!regions.some(({ slug }) => slug === region)) return { notFound: true };
  const posts = await publishedPosts("pages", region, { slug: "home" });
  if (!posts[0]) return { notFound: true };
  return { props: { initialAcf: posts[0].acf, seoDescription: postDescription(posts[0]) } };
};

export const getServerSideProps = withGlobalPages(regionalProps);

export default function Route(props: GlobalContentProps | { initialAcf: HomeAcf }) {
  return 'trail' in props ? <Content {...props} /> : <RegionHome {...props} />;
}
