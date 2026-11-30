import { FilterItem, queryType } from "../types/resources";
import {
  MultimediaObject,
  MultimediaResponse,
  MultimediaServiceDto,
} from "../types/multimediaTypes";
import {
  mapJoinedMultLangArrayToFilterItem,
  parseMultLangFilter,
  parseMultLangStringAttr,
} from "./utils";

import { collectionPage, loadAllResources, repositoryQuery } from "./resourceCollection";

import { DefaultResourceDto, DefaultResourceItemDto } from "../types/defaultResource";
import SparkMD5 from "spark-md5";
import axios from "axios";
import { getRegionByCountry } from "@/components/feed/utils";

const resolveDescription = (obj: MultimediaObject, lang: string): string => {
  const descriptions = Array.isArray(obj.description)
    ? obj.description
    : obj.description
    ? [obj.description]
    : [];
  const nonEmptyDescriptions = descriptions
    .map((description) => String(description).trim())
    .filter(Boolean);

  const multilingualDescription = nonEmptyDescriptions
    .flatMap((description) => description.split("|"))
    .map((description) => {
      const separatorIndex = description.indexOf("^");
      return separatorIndex > 0
        ? {
            lang: description.slice(0, separatorIndex),
            content: description.slice(separatorIndex + 1),
          }
        : null;
    })
    .find((description) => description?.lang === lang)?.content;

  if (multilingualDescription?.trim()) {
    return multilingualDescription.trim();
  }

  if (nonEmptyDescriptions[0]) return nonEmptyDescriptions[0];

  const contentNotes = Array.isArray(obj.content_notes)
    ? obj.content_notes
    : obj.content_notes
    ? [obj.content_notes]
    : [];
  return contentNotes.map((note) => String(note).trim()).find(Boolean) || "";
};

const FALLBACK_THUMBNAIL = "/local/jpeg/multimedia.jpg";

export class MultimediaService {
  private collections = new Map<string, {
    expires: number;
    promise: Promise<DefaultResourceItemDto[]>;
  }>();
  private thumbnails = new Map<string, { expires: number; promise: Promise<string> }>();

  private collection(lang: string): Promise<DefaultResourceItemDto[]> {
    const cached = this.collections.get(lang);
    if (cached && cached.expires > Date.now()) return cached.promise;
    if (this.collections.size >= 5) this.collections.delete(this.collections.keys().next().value!);
    const entry = {
      expires: Infinity,
      promise: loadAllResources((size, offset) =>
        this.getMultimediaResource(size, offset, lang)
      ),
    };
    this.collections.set(lang, entry);
    void entry.promise.then(() => {
      entry.expires = Date.now() + 60_000;
    }, () => {
      if (this.collections.get(lang) === entry) this.collections.delete(lang);
    });
    return entry.promise;
  }

  private resolveThumbnail(url: string, type: string): Promise<string> {
    if (!url) return Promise.resolve(FALLBACK_THUMBNAIL);
    const key = `${type}:${url}`;
    const cached = this.thumbnails.get(key);
    if (cached && cached.expires > Date.now()) return cached.promise;
    if (this.thumbnails.size >= 1000) this.thumbnails.delete(this.thumbnails.keys().next().value!);
    const entry = {
      expires: Infinity,
      promise: (async () => {
        try {
          if (type === "video") {
            const { data } = await axios.post('/api/video-thumbnail', { url }, { timeout: 3000 });
            return data.thumbnail || FALLBACK_THUMBNAIL;
          }
          if (/\.(?:jpe?g|png|gif|webp|svg)(?:[?#]|$)/i.test(url)) return url;
          if (["Imagem fixa", "Slide"].includes(type)) {
            // This endpoint already reuses generated PDFs from the server cache.
            const { data } = await axios.post('/api/pdf-image', { url }, { timeout: 30000 });
            return data.file || FALLBACK_THUMBNAIL;
          }
          return FALLBACK_THUMBNAIL;
        } catch {
          return FALLBACK_THUMBNAIL;
        }
      })(),
    };
    this.thumbnails.set(key, entry);
    void entry.promise.then((thumbnail) => {
      // Retry temporary failures soon; successful previews survive page changes.
      entry.expires = Date.now() + (thumbnail === FALLBACK_THUMBNAIL ? 30_000 : 86_400_000);
    });
    return entry.promise;
  }

  private async populateThumbnails(items: DefaultResourceItemDto[]): Promise<void> {
    await mapConcurrent(items, 2, async (item) => {
      item.thumbnail = await this.resolveThumbnail(item.link, item.modality || "");
    });
  }

  public getResources = async (
    count: number,
    start: number,
    queryItems?: Array<queryType>,
    lang?: string
  ): Promise<MultimediaServiceDto> => {
    try {
      const query = repositoryQuery('thematic_area:"TMGL"', queryItems);
      const q = "*:*";

      let { data } = await axios.post<MultimediaResponse>(`/api/multimedia`, {
        query,
        count,
        start,
        q,
        lang,
      });
      let returnObj = data.data.diaServerResponse[0];

      await mapConcurrent(returnObj.response.docs, 2, async (doc) => {
        doc.thumbnail = doc.media_type === "video"
          ? await this.getVideoThumbnail(doc)
          : doc.link[0];
      });

      returnObj.response.docs = returnObj.response.docs.reverse();

      return {
        data: returnObj.response.docs,
        totalFound: returnObj.response.numFound,
        languageFilters: returnObj.facet_counts.facet_fields.language.map(
          (k) => {
            return { type: k[0], count: parseInt(k[1]) };
          }
        ),
        regionFilters: returnObj.facet_counts.facet_fields.scope_region.map(
          (k) => {
            return { type: k[0], count: k[1] };
          }
        ),
        thematicAreaFilters:
          returnObj.facet_counts.facet_fields.descriptor_filter.map((k) => {
            return { type: k[0], count: parseInt(k[1]) };
          }),
        countryFilters: [],
        typeFilters: parseMultLangFilter(
          data.data.diaServerResponse[0].facet_counts.facet_fields.media_type_filter.map(
            ([joinedLangStr]) => joinedLangStr.replace(/\^/g, "|")
          )
        ),
      };
    } catch (error) {
      throw new Error("Error while searching medias");
    }
  };

  public getMultimediaResource = async (
    count: number,
    start: number,
    lang: string,
    queryItems?: Array<queryType>,
    and?: boolean,
    baseFilter?: string,
    thumbnail?: boolean
  ): Promise<DefaultResourceDto> => {
    const query = repositoryQuery(
      `thematic_area:"${baseFilter || "TMGL"}"`,
      queryItems
    );
    const q = "*:*";

    let { data } = await axios.post<MultimediaResponse>(`/api/multimedia`, {
      query,
      count,
      start,
      q,
      lang,
    });
    if (data) {
      const docs = [];
      const docsRaw = data.data.diaServerResponse[0].response.docs;

      for (const d of docsRaw) {

        docs.push({
          excerpt: resolveDescription(d, lang),
          id: d.id.toString(),
          link: d.link[0],
          resourceType: d.media_type_display
            ? parseMultLangStringAttr(
                d.media_type_display[0]
                  .split("|")
                  .map((i) => i.replace("^", "|"))
              ).find((i) => i.lang == lang)?.content
            : "",
          documentType: d.media_type_display
            ? parseMultLangStringAttr(
                d.media_type_display[0]
                  .split("|")
                  .map((i) => i.replace("^", "|"))
              ).find((i) => i.lang == lang)?.content
            : "",
          title: d.title_translated
            ? d.title_translated[0]
            : d.title
            ? d.title
            : "",
          thumbnail: d.thumbnail,
          modality: d.media_type,
          country: d.publication_country
            ? parseMultLangStringAttr(
                d.publication_country[0]
                  .split("|")
                  .map((i) => i.replace("^", "|"))
              ).find((i) => i.lang == lang)?.content
            : "",
          thematicArea: d.descriptor,
          year: d.publication_year,
          region: d.publication_country
            ? getRegionByCountry([
                parseMultLangStringAttr(
                  d.publication_country[0]
                    .split("|")
                    .map((i) => i.replace("^", "|"))
                ).find((i) => i.lang == lang)?.content || "",
              ])[0]
            : "",
        });
      }
      if (thumbnail) await this.populateThumbnails(docs);
      return {
        data: docs,
        countryFilter: data.data.diaServerResponse[0].response.docs
          .map((d) => {
            if (d.publication_country) {
              const item = parseMultLangStringAttr(
                d.publication_country[0]
                  .split("|")
                  .map((i) => i.replace("^", "|"))
              ).find((i) => i.lang == lang)?.content;
              return {
                type: item ? item : "",
                count: 1,
              };
            }
            return { type: "", count: 0 };
          }) // remove vazios
          .filter((i) => i.type !== "" && i.count > 0)
          // agrupa por type
          .reduce((acc: FilterItem[], cur: FilterItem) => {
            const found = acc.find((x: any) => x.type === cur.type);
            if (found) {
              found.count += cur.count;
            } else {
              acc.push({ ...cur });
            }
            return acc;
          }, []),
        documentTypeFilter:
          data.data.diaServerResponse[0].facet_counts.facet_fields.media_type_filter.map(
            (y) => {
              return {
                type:
                  parseMultLangStringAttr(
                    y[0].split("|").map((i) => i.replace("^", "|"))
                  ).find((i) => i.lang == lang)?.content || "",
                count: y[1],
              };
            }
          ),
        eventFilter: [],
        regionFilter: getRegionByCountry(
          data.data.diaServerResponse[0].response.docs.map((d) => {
            if (d.publication_country) {
              const item = parseMultLangStringAttr(
                d.publication_country[0]
                  .split("|")
                  .map((i) => i.replace("^", "|"))
              ).find((i) => i.lang == lang)?.content;
              return item ? item : "";
            }
            return "";
          })
        ).map((r) => {
          return { type: r, count: 99 };
        }),
        thematicAreaFilter:
          data.data.diaServerResponse[0].facet_counts.facet_fields.descriptor_filter.map(
            (y) => {
              return { type: y[0], count: parseInt(y[1]) };
            }
          ),
        yearFilter:
          data.data.diaServerResponse[0].facet_counts.facet_fields.publication_year.map(
            (y) => {
              return { type: y[0], count: parseInt(y[1]) };
            }
          ),
        resourceTypeFilter: mapJoinedMultLangArrayToFilterItem(
          data.data.diaServerResponse[0].facet_counts.facet_fields
            .media_type_filter,
          lang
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

  public getDefaultResources = async (
    count: number,
    start: number,
    lang: string,
    queryItems?: Array<queryType>,
    thumbnail?: boolean
  ): Promise<DefaultResourceDto> => {
    const resources = await this.collection(lang);
    const page = collectionPage(resources, count, start, queryItems);
    // Keep cached metadata immutable and prepare only the visible page.
    page.data = page.data.map((item) => ({ ...item }));
    if (thumbnail) await this.populateThumbnails(page.data);
    return {
      ...page,
      resourceTypeFilter: page.documentTypeFilter,
    };
  };

  public getItem = async (
    id: string,
    lang: string
  ): Promise<MultimediaResponse> => {
    const response = await axios.post<MultimediaResponse>(`/api/multimedia`, {
      id,
      lang,
    });
    return response.data;
  };

  public getVideoThumbnail = async (obj: MultimediaObject): Promise<string> => {
    return this.resolveThumbnail(obj.link[0], "video");
  };

  public getCachedThumbnailPath(url: string): string {
    const hash = SparkMD5.hash(url);
    return `/pdfs/${hash}.png`;
  }
}

async function mapConcurrent<T>(items: T[], limit: number, task: (item: T) => Promise<unknown>) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      await task(item);
    }
  }));
}
