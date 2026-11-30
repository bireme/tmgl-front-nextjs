import { useEffect, useState } from "react";
import { FetchRSSFeed } from "@/services/rss/RssService";
import { ArticleDTO } from "@/services/types/rssFeedTypes";

/** Only expose records loaded for the current page and collection strategy. */
export function useLiteratureReviews(filter: string | undefined, pageKey: string) {
  const strategy = filter?.trim() || "";
  const key = JSON.stringify([pageKey, strategy]);
  const [result, setResult] = useState<{ key: string; posts: ArticleDTO[] }>();

  useEffect(() => {
    let active = true;
    if (strategy) {
      FetchRSSFeed(0, 10, 1, undefined, strategy)
        .then((posts) => {
          if (active) setResult({ key, posts });
        })
        .catch(() => {
          if (active) setResult({ key, posts: [] });
        });
    }
    return () => { active = false; };
  }, [key, strategy]);

  return strategy && result?.key === key ? result.posts : [];
}
