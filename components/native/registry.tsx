// The site's route table. Each route is a component under components/native/.
import type { ComponentType } from "react";
import type { Route, SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";

export type NativePageProps = { config: SiteConfig; content: PageContent; route: Route };

export type NativeRouteEntry = {
  path: string;
  component: ComponentType<NativePageProps>;
};

import HomePage from "./HomePage";
import PricingPage from "./PricingPage";
import LegalPage, { ContactPage } from "./LegalPage";

export const nativeRouteEntries: NativeRouteEntry[] = [
  { path: "/", component: HomePage },
  { path: "/pricing/", component: PricingPage },
  { path: "/privacy/", component: LegalPage },
  { path: "/terms/", component: LegalPage },
  { path: "/refund/", component: LegalPage },
  { path: "/contact/", component: ContactPage },
];

export const nativeRoutes: Record<string, ComponentType<NativePageProps>> = Object.fromEntries(
  nativeRouteEntries.map((e) => [e.path, e.component]),
);
