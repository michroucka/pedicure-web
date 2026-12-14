-- CreateEnum
CREATE TYPE "AdminRole" AS ENUM ('ADMIN', 'PAYMENTS');

-- CreateEnum
CREATE TYPE "GiftVoucherStatus" AS ENUM ('PENDING', 'PAID', 'CANCELLED');

-- CreateEnum
CREATE TYPE "VoucherPaymentMethod" AS ENUM ('TRANSFER', 'IN_PERSON');

-- CreateEnum
CREATE TYPE "VoucherCancelReason" AS ENUM ('UNPAID', 'REFUNDED');

-- AlterTable
ALTER TABLE "AdminUser" ADD COLUMN     "role" "AdminRole" NOT NULL DEFAULT 'ADMIN';

-- CreateTable
CREATE TABLE "GiftVoucher" (
    "id" TEXT NOT NULL,
    "orderToken" TEXT NOT NULL,
    "variableSymbol" INTEGER NOT NULL,
    "amount" INTEGER NOT NULL,
    "buyerName" TEXT,
    "buyerEmail" TEXT,
    "buyerPhone" TEXT,
    "status" "GiftVoucherStatus" NOT NULL DEFAULT 'PENDING',
    "code" TEXT,
    "validUntil" TIMESTAMP(3),
    "paymentMethod" "VoucherPaymentMethod",
    "paidAt" TIMESTAMP(3),
    "paidBy" TEXT,
    "redeemedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "cancelReason" "VoucherCancelReason",
    "buyerDataErasedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GiftVoucher_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GiftVoucher_orderToken_key" ON "GiftVoucher"("orderToken");

-- CreateIndex
CREATE UNIQUE INDEX "GiftVoucher_variableSymbol_key" ON "GiftVoucher"("variableSymbol");

-- CreateIndex
CREATE UNIQUE INDEX "GiftVoucher_code_key" ON "GiftVoucher"("code");

-- CreateIndex
CREATE INDEX "GiftVoucher_status_idx" ON "GiftVoucher"("status");

-- CreateIndex
CREATE INDEX "GiftVoucher_buyerEmail_idx" ON "GiftVoucher"("buyerEmail");

