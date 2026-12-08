-- DropIndex
DROP INDEX "VerificationToken_token_key";
-- CreateTable
CREATE TABLE "SignInAttempt" (
    "identifier" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SignInAttempt_pkey" PRIMARY KEY ("identifier")
);
