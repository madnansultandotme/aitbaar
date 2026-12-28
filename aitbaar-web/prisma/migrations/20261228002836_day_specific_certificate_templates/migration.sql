-- CreateTable
CREATE TABLE "DayCertificateTemplate" (
    "id" TEXT NOT NULL,
    "dayId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DayCertificateTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DayCertificateTemplate_dayId_key" ON "DayCertificateTemplate"("dayId");

-- CreateIndex
CREATE INDEX "DayCertificateTemplate_dayId_idx" ON "DayCertificateTemplate"("dayId");

-- CreateIndex
CREATE INDEX "DayCertificateTemplate_templateId_idx" ON "DayCertificateTemplate"("templateId");

-- AddForeignKey
ALTER TABLE "DayCertificateTemplate" ADD CONSTRAINT "DayCertificateTemplate_dayId_fkey" FOREIGN KEY ("dayId") REFERENCES "EventDay"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DayCertificateTemplate" ADD CONSTRAINT "DayCertificateTemplate_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "CertificateTemplate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
