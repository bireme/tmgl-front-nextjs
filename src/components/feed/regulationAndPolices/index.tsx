import { useCallback, useMemo, useContext, useEffect, useState } from "react";
import {} from "@/services/types/regulationsAndPolices";

import { Center, Flex, Grid, LoadingOverlay, Title } from "@mantine/core";
import { DefaultFeedFilterComponent, ResourceFilters } from "../filters";
import {
  DefaultResourceDto,
  DefaultResourceItemDto,
} from "@/services/types/defaultResource";

import { GlobalContext } from "@/contexts/globalContext";
import { Pagination } from "../pagination";
import { RegulationsAndPolicesService } from "@/services/apiRepositories/RegulationAndPolices";
import { ResourceCard } from "../resourceitem";
import { initialFilters } from "../utils";
import { queryType } from "@/services/types/resources";
import { removeHTMLTagsAndLimit } from "@/helpers/stringhelper";
import styles from "../../../styles/components/resources.module.scss";

export const RegulationsAndPolicesFeed = ({
  displayType,
  country,
  region,
  thematicArea,
}: {
  displayType: string;
  country?: string;
  region?: string;
  thematicArea?: string;
}) => {
  const { globalConfig, language } = useContext(GlobalContext);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const _service = useMemo(() => new RegulationsAndPolicesService(), []);
  const count = 12;
  const [page, setPage] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [filter, setFilter] = useState<queryType[]>([]);
  const [items, setItems] = useState<DefaultResourceItemDto[]>([]);
  const [apiResponse, setApiResponse] = useState<DefaultResourceDto>();
  const [initialFilterDone, setInitialFilterDone] = useState<boolean>(false);

  const applyFilters = useCallback(async (queryList?: queryType[]) => {
    setFilter(queryList ? queryList : []);
    setPage(0);
  }, []);
  const getRegulationsAndPolicies = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const response = await _service.getResources(
        count,
        page * count,
        language,
        filter && filter.length > 0 ? filter : undefined
      );

      setTotalPages(Math.max(1, Math.ceil(response.totalFound / count)));
      setItems(response.data);
      setApiResponse(response);
      if ((country || region || thematicArea) && !initialFilterDone) {
        initialFilters(
          applyFilters,
          setLoading,
          setInitialFilterDone,
          country,
          thematicArea,
          region
        );
      }
    } catch {
      setLoadError(true);
      setItems([]);
      setApiResponse(undefined);
      setTotalPages(1);
    }
    setLoading(false);
  }, [_service, applyFilters, country, filter, initialFilterDone, language, page, region, thematicArea]);

  useEffect(() => {
    if (globalConfig) getRegulationsAndPolicies();
  }, [page, filter, thematicArea, region, country, globalConfig, getRegulationsAndPolicies]);

  return (
    <>
      <LoadingOverlay visible={loading} style={{ position: "fixed" }} />
      {loadError && (
        <Center role="alert" style={{ gap: 12 }}>
          <span>We could not load this collection. Please try again.</span>
          <button type="button" onClick={getRegulationsAndPolicies}>Try again</button>
        </Center>
      )}
      <Grid>
        <Grid.Col span={{ md: 3, base: 12 }} order={{ base: 2, sm: 1 }}>
          {apiResponse ? (
            <DefaultFeedFilterComponent
              applyFilters={applyFilters}
              apiResponse={apiResponse}
              showLanguageFilter
            />
          ) : (
            <></>
          )}
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 9 }} order={{ base: 2, sm: 1 }}>
          {apiResponse ? (
            <Title order={4} mb={30} fw={400}>
              Showing {items.length} of {apiResponse?.totalFound} results found
            </Title>
          ) : (
            <></>
          )}
          <div 
            className={`${styles.ResourcesGrid} ${displayType === "column" ? styles.columnMode : styles.rowMode}`}
          >
            {items.length > 0 ? (
              <>
                {items.map((i, k) => {
                  return (
                    <ResourceCard
                      displayType={displayType}
                      key={k}
                      title={
                        removeHTMLTagsAndLimit(i.title, 120) +
                        `${i.title.length > 120 ? "..." : ""}`
                      }
                      excerpt={
                        removeHTMLTagsAndLimit(i.excerpt, 180) +
                        `${i.excerpt.length > 180 ? "..." : ""}`
                      }
                      tags={[
                        ...(i.country
                          ? [
                              {
                                name: i.country,
                                type: "country",
                              },
                            ]
                          : []),
                        ...(i.region
                          ? [
                              {
                                name: i.region,
                                type: "region",
                              },
                            ]
                          : []),
                        ...(Array.isArray(i.thematicArea)
                          ? i.thematicArea
                              .filter((tag) => tag.trim() !== "") // Remove strings vazias ou com apenas espaços
                              .map((tag) => ({
                                name: tag,
                                type: "descriptor",
                              }))
                          : i.thematicArea
                          ? [
                              {
                                name: i.thematicArea,
                                type: "descriptor",
                              },
                            ]
                          : []),
                      ]}
                      target="_blank"
                      type={i.documentType}
                      link={i.link}
                      className={styles.GridMode}
                    />
                  );
                })}
              </>
            ) : loading ? (
              <></>
            ) : (
              <div
                style={{ 
                  height: "400px", 
                  width: "100%", 
                  display: "flex", 
                  justifyContent: "center", 
                  alignItems: "center",
                  gridColumn: "1 / -1"
                }}
              >
                {apiResponse?.totalFound == 0 ? (
                  <Center>No results found!</Center>
                ) : (
                  <></>
                )}
              </div>
            )}
          </div>
          <div className={styles.PaginationContainer}>
            <Pagination
              callBack={setPage}
              currentIndex={page}
              totalPages={totalPages}
            />
          </div>
        </Grid.Col>
      </Grid>
    </>
  );
};
