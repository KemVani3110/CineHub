export type RecommendationFeedback = {
  mediaType: "movie" | "tv";
  mediaId: number;
  status: "dismissed" | "watched";
  genreIds: number[];
  title?: string;
  updatedAt?: number;
};

export function recommendationFeedbackKey(item: Pick<RecommendationFeedback, "mediaType" | "mediaId">) {
  return `${item.mediaType}:${item.mediaId}`;
}
export const RECOMMENDATION_FEEDBACK_COLLECTION = "recommendation_feedback";
