import { DefaultResourceDto } from "../types/defaultResource";
import { queryType } from "../types/resources";
import { getLegislationResources } from "./legislationResources";
import { collectionPage, loadAllResources } from "./resourceCollection";

export class RegulationsAndPolicesService {
  public getResources = async (
    count: number,
    start: number,
    lang: string,
    queryItems?: Array<queryType>,
    _and?: boolean
  ): Promise<DefaultResourceDto & { hasNext: boolean }> => {
    // Quality control: this collection consumes the legislative source only.
    const resources = await loadAllResources((size, offset) =>
      this.getLegislations(size, offset, lang)
    );
    return collectionPage(resources, count, start, queryItems);
  };

  public getLegislations = async (
    count: number,
    start: number,
    lang: string,
    queryItems?: Array<queryType>,
    _and?: boolean
  ): Promise<DefaultResourceDto> =>
    getLegislationResources(count, start, lang, "TMGL", queryItems);
}
