import { useEffect, useState } from "react";

export function useDetailTabs(mediaId: string | string[] | undefined, ready: boolean, episodeLinks = false) {
  const [activeTab, setActiveTab] = useState("overview");
  const [openReviews, setOpenReviews] = useState(false);

  useEffect(() => {
    const readLink = () => {
      const isReviews = window.location.hash === "#reviews";
      const isEpisode = episodeLinks && /^#episode-\d+-\d+$/.test(window.location.hash);
      setActiveTab(isReviews ? "reviews" : isEpisode ? "seasons" : "overview");
      setOpenReviews(isReviews);
    };

    readLink();
    window.addEventListener("hashchange", readLink);
    return () => window.removeEventListener("hashchange", readLink);
  }, [mediaId, episodeLinks]);

  useEffect(() => {
    if (!ready || !openReviews || activeTab !== "reviews") return;
    const frame = requestAnimationFrame(() => {
      document.getElementById("reviews")?.scrollIntoView({ block: "start" });
      setOpenReviews(false);
    });
    return () => cancelAnimationFrame(frame);
  }, [activeTab, openReviews, ready]);

  function handleTabChange(tab: string) {
    setActiveTab(tab);
    setOpenReviews(false);
    const url = new URL(window.location.href);
    if (tab === "reviews") url.hash = "reviews";
    else if (url.hash === "#reviews" || (tab !== "seasons" && url.hash.startsWith("#episode-"))) url.hash = "";
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
  }

  return { activeTab, handleTabChange };
}
