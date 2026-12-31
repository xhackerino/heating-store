CREATE TABLE "SiteSettings" (
  "id" TEXT NOT NULL DEFAULT 'main',
  "companyName" TEXT NOT NULL DEFAULT 'Heating Store',
  "legalName" TEXT NOT NULL DEFAULT 'Heating Store Demo Ltd',
  "legalAddress" TEXT NOT NULL DEFAULT '123 Example Street, Springfield, 00000',
  "registrationNumber" TEXT NOT NULL DEFAULT '00000000',
  "taxNumber" TEXT NOT NULL DEFAULT '00-0000000',
  "phone" TEXT NOT NULL DEFAULT '+1 (202) 555-0123',
  "orderEmail" TEXT NOT NULL DEFAULT 'orders@example.com',
  "generalEmail" TEXT NOT NULL DEFAULT 'john.doe@example.com',
  "telegram" TEXT NOT NULL DEFAULT '@example',
  "facebook" TEXT NOT NULL DEFAULT 'example',
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SiteSettings_pkey" PRIMARY KEY ("id")
);
