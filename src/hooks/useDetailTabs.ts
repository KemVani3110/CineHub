import { useEffect, useState } from "react";

export function useDetailTabs(mediaId: string | string[] | undefined, ready: boolean) {
  const [activeTab, setActiveTab] = useState("overview");
  const [openReviews, setOpenReviews] = useState(false);

  useEffect(() => {
    const readLink = () => {
      const isReviews = window.location.hash === "#reviews";
      setActiveTab(isReviews ? "reviews" : "overview");
      setOpenReviews(isReviews);
    };

    readLink();
    window.addEventListener("hashchange", readLink);
    return () => window.removeEventListener("hashchange", readLink);
  }, [mediaId]);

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
    else if (url.hash === "#reviews") url.hash = "";
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
  }

  return { activeTab, handleTabChange };
}
