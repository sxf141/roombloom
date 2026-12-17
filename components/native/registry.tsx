// The site's route table. Each route is its own component under components/native/.
import type { ComponentType } from "react";
import type { Route, SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";

import GuidePage from "./GuidePage";
import HomePage from "./HomePage";
import PricingPage from "./PricingPage";
import PrivacyPage from "./PrivacyPage";
import TermsPage from "./TermsPage";
import RefundPage from "./RefundPage";
import ContactPage from "./ContactPage";

export type NativePageProps = { config: SiteConfig; content: PageContent; route: Route };

export type NativeRouteEntry = {
  path: string;
  component: ComponentType<NativePageProps>;
};

export const nativeRouteEntries: NativeRouteEntry[] = [
  { path: "/methodology/", component: GuidePage },
  { path: "/measure/", component: GuidePage },
  { path: "/rental/", component: GuidePage },
  { path: "/move-in-day/", component: GuidePage },
  { path: "/living-room/", component: GuidePage },
  { path: "/small-apartment/", component: GuidePage },
  { path: "/", component: HomePage },
  { path: "/pricing/", component: PricingPage },
  { path: "/privacy/", component: PrivacyPage },
  { path: "/terms/", component: TermsPage },
  { path: "/refund/", component: RefundPage },
  { path: "/contact/", component: ContactPage },
];

// Written as a literal on purpose: one line per page, keyed by the route's normalized path.
export const nativeRoutes: Record<string, ComponentType<NativePageProps>> = {
  "/": HomePage,
  "/methodology/": GuidePage,
  "/measure/": GuidePage,
  "/rental/": GuidePage,
  "/move-in-day/": GuidePage,
  "/living-room/": GuidePage,
  "/small-apartment/": GuidePage,
  "/pricing/": PricingPage,
  "/privacy/": PrivacyPage,
  "/terms/": TermsPage,
  "/refund/": RefundPage,
  "/contact/": ContactPage,
};
