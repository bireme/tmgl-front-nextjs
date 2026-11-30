import {
  mapBibliographicTypes,
  mapJoinedMultLangArrayToFilterItem,
  parseMultLangStringAttr,
} from "./utils";

import { BibliographicServerResponseDTO } from "../types/bibliographicDto";
import { DefaultResourceDto } from "../types/defaultResource";
import { getLegislationResources } from "./legislationResources";
import { collectionPage, loadAllResources, repositoryQuery } from "./resourceCollection";
import { LisService } from "./LisService";
import { MultimediaService } from "./MultimediaService";
import axios from "axios";
import { getRegionByCountry } from "@/components/feed/utils";
import { queryType } from "../types/resources";

export class GlobalSummitService {
  public getResources = async (
    count: number,
    start: number,
    lang: string,
    queryItems?: Array<queryType>,
    _and?: boolean
  ): Promise<DefaultResourceDto> => {
    const multimediaService = new MultimediaService();
    const lisService = new LisService();
    const sources = await Promise.all([
      loadAllResources((size, offset) => this.getBibliographic(size, offset, lang)),
      loadAllResources((size, offset) =>
        multimediaService.getMultimediaResource(size, offset, lang, undefined, false, "GTMSummit")
      ),
      loadAllResources((size, offset) => this.getLegislations(size, offset, lang)),
      loadAllResources((size, offset) =>
        lisService.getLisResources(size, offset, lang, undefined, false, "GTMSummit")
      ),
    ]);
    return collectionPage(sources.flat(), count, start, queryItems);
  };

  public getBibliographic = async (
    count: number,
    start: number,
    lang: string,
    queryItems?: Array<queryType>,
    _and?: boolean
  ): Promise<DefaultResourceDto> => {
    let query = undefined;
    let q = undefined;
    query = repositoryQuery(
      'database:"GTM Summit - The First WHO Traditional Medicine Global Summit"',
      queryItems
    );
    q = "*:*";
    const { data } = await axios.post<BibliographicServerResponseDTO>(
      `/api/bibliographic`,
      {
        query,
        count,
        start,
        q,
        lang,
      }
    );
    if (data) {
      return {
        data: data.data.diaServerResponse[0].response.docs.map((d) => {
          return {
            excerpt: d.reference_abstract ? d.reference_abstract[0] : "",
            title: d.reference_title?.[0] || "",
            id: d.id,
            link: d.link ? d.link[0] : "",
            country: d.publication_country
              ? parseMultLangStringAttr(
                  d.publication_country[0]
                    .split("|")
                    .map((i) => i.replace("^", "|"))
                ).find((i) => i.lang == lang)?.content
              : "",
            documentType: mapBibliographicTypes(d.publication_type?.[0] || ""),
            year: d.publication_year,
            thematicArea: d.mh,
            region: d.publication_country
              ? getRegionByCountry([
                  parseMultLangStringAttr(
                    d.publication_country[0]
                      .split("|")
                      .map((i) => i.replace("^", "|"))
                  ).find((i) => i.lang == lang)?.content || "",
                ])[0]
              : "",
          };
        }),
        countryFilter: mapJoinedMultLangArrayToFilterItem(
          data.data.diaServerResponse[0].facet_counts.facet_fields
            .publication_country,
          lang
        ),
        documentTypeFilter:
          data.data.diaServerResponse[0].facet_counts.facet_fields.publication_type.map(
            (t) => {
              return {
                type: mapBibliographicTypes(t[0]),
                count: t[1],
              };
            }
          ),
        eventFilter: [],
        regionFilter: getRegionByCountry(
          mapJoinedMultLangArrayToFilterItem(
            data.data.diaServerResponse[0].facet_counts.facet_fields
              .publication_country,
            lang
          ).map((c) => c.type)
        ).map((r) => {
          return { type: r, count: 99 };
        }),
        thematicAreaFilter:
          data.data.diaServerResponse[0].facet_counts.facet_fields.descriptor_filter.map(
            (t) => {
              return {
                type: t[0],
                count: t[1],
              };
            }
          ),
        yearFilter:
          data.data.diaServerResponse[0].facet_counts.facet_fields.publication_year.map(
            (t) => {
              return {
                type: t[0],
                count: t[1],
              };
            }
          ),
        totalFound: data.data.diaServerResponse[0].response.numFound,
      };
    }
    return {
      data: [],
      countryFilter: [],
      documentTypeFilter: [],
      eventFilter: [],
      regionFilter: [],
      thematicAreaFilter: [],
      yearFilter: [],
      totalFound: 0,
    };
  };

  public getLegislations = async (
    count: number,
    start: number,
    lang: string,
    queryItems?: Array<queryType>,
    _and?: boolean
  ): Promise<DefaultResourceDto> =>
    getLegislationResources(count, start, lang, "GTMSummit", queryItems);
}
