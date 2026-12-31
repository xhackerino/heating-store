/** Placeholder details; the real ones are edited in the admin panel. */
export const DEFAULT_SITE_SETTINGS = {
  id: "main",
  companyName: "Heating Store",
  legalName: "Heating Store Demo Ltd",
  legalAddress: "123 Example Street, Springfield, 00000",
  registrationNumber: "00000000",
  taxNumber: "00-0000000",
  phone: "+1 (202) 555-0123",
  orderEmail: "orders@example.com",
  generalEmail: "john.doe@example.com",
  telegram: "@example",
  facebook: "example",
} as const;

export type SiteSettingsData = { [K in keyof typeof DEFAULT_SITE_SETTINGS]: string };
