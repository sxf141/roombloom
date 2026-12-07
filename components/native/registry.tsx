// The site's route table. Each route is its own component under components/native/.
import type { ComponentType } from "react";
import type { Route, SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";

import GuidePage from "./GuidePage.tsx";
import HomePage from "./HomePage.tsx";
import PricingPage from "./PricingPage.tsx";
import PrivacyPage from "./PrivacyPage.tsx";
import TermsPage from "./TermsPage.tsx";
import RefundPage from "./RefundPage.tsx";
import ContactPage from "./ContactPage.tsx";

export type NativePageProps = { config: SiteConfig; content: PageContent; route: Route };

export type NativeRouteEntry = {
  path: string;
  component: ComponentType<NativePageProps>;
};

export const nativeRouteEntries: NativeRouteEntry[] = [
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
  "/living-room/": GuidePage,
  "/small-apartment/": GuidePage,
  "/pricing/": PricingPage,
  "/privacy/": PrivacyPage,
  "/terms/": TermsPage,
  "/refund/": RefundPage,
  "/contact/": ContactPage,
};
