// The pricing contract (.shipsite/plan/pricing.md), as the page shows it.
export type Tier = {
  id: "free" | "pro" | "pro-annual";
  name: string;
  period: "none" | "month" | "year";
  price: number;
  popular?: boolean;
  items: string[];
};
export const TIERS: Tier[] = [
  {
    id: "free",
    name: "Free",
    period: "none",
    price: 0,
    items: [
      "Identify major furniture from a photo on your device",
      "Add pieces the detector missed",
      "Choose a goal and constraints, such as keeping your sofa",
      "Get a basic layout checklist on your device",
      "Update your checklist after measuring",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    period: "month",
    price: 6.99,
    popular: true,
    items: [
      "60 cloud photo analyses per month",
      "Keep, move, measure and add lists for each room",
      "Run another analysis after entering measurements",
      "Size ranges for suggested additions",
      "No-cost improvements using what you own",
    ],
  },
  {
    id: "pro-annual",
    name: "Pro",
    period: "year",
    price: 69,
    items: [
      "All the features of Pro monthly",
      "Same monthly allowance, refreshed each month",
      "Price fixed for the paid year",
      "Cancel and keep access until the paid year ends",
    ],
  },
];
