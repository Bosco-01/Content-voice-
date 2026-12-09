-- Link local users to ContentVoice backend accounts; record which audio files each clip has.
ALTER TABLE "User" ADD COLUMN "backendId" INTEGER;
CREATE UNIQUE INDEX "User_backendId_key" ON "User"("backendId");
ALTER TABLE "Clip" ADD COLUMN "formats" TEXT[] DEFAULT ARRAY['mp3', 'wav']::TEXT[];
