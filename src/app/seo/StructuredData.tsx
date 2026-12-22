import { getEntityGraph } from "./schemas";

export function StructuredData() {
  const json = JSON.stringify(getEntityGraph()).replaceAll("<", "\\u003c");
  return <script type="application/ld+json">{json}</script>;
}
