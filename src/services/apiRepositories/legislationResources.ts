import axios from "axios";
import { documentLanguages } from "@/helpers/language";
import { getRegionByCountry } from "@/components/feed/utils";
import { DefaultResourceDto } from "../types/defaultResource";
import { LegislationServerResponseDTO } from "../types/legislationsTypes";
import { queryType } from "../types/resources";
import { collectionPage, repositoryQuery } from "./resourceCollection";
import { parseMultLangStringAttr } from "./utils";

function countryName(value: string | string[] | undefined, lang: string): string {
  const entries = (Array.isArray(value) ? value : [value || ""])
    .flatMap((item) => item.split("|"))
    .map((item) => item.replace("^", "|"));
  const names = parseMultLangStringAttr(entries);
  return names.find((item) => item.lang === lang)?.content ||
    names.find((item) => item.lang === "en")?.content || "";
}

export async function getLegislationResources(
  count: number,
  start: number,
  lang: string,
  thematicArea: "TMGL" | "GTMSummit",
  queryItems?: queryType[]
): Promise<DefaultResourceDto> {
  const { data } = await axios.post<LegislationServerResponseDTO>("/api/legislations", {
    // TMGL-Africa is the verified indexed_database label. Collection membership
    // is defined by thematic_area so additional Summit legislation is included.
    query: repositoryQuery(`thematic_area:"${thematicArea}"`, queryItems),
    count,
    start,
    q: "*:*",
    lang,
  });
  const response = data.data.diaServerResponse[0].response;
  const resources = response.docs.map((doc) => {
    const fulltext = doc.fulltext?.[0] || "";
    const englishCountry = countryName(doc.scope_region, "en");
    return {
      id: doc.id,
      title: doc.title || "",
      excerpt: doc.official_ementa?.[0] || "",
      link: fulltext.includes("|") ? fulltext.slice(fulltext.indexOf("|") + 1) : fulltext,
      country: countryName(doc.scope_region, lang),
      region: englishCountry ? getRegionByCountry([englishCountry])[0] : undefined,
      documentType: "Legislation",
      thematicArea: doc.descriptor || [],
      year: doc.publication_year,
      languages: documentLanguages(doc.language),
    };
  });
  return { ...collectionPage(resources, resources.length, 0), totalFound: response.numFound };
}
