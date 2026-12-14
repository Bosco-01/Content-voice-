# Connect audio storage on Vercel

**Who this is for:** whoever manages the Content Voice project on Vercel.

**When you need it:** a new clip plays, but the Studio shows *"We couldn't save this clip to your History, so download it now if you want to keep it."* That message means the app couldn't store the audio file. Users can still hear and download the clip, but it doesn't go into History.

On Vercel the app stores audio in a **private** Vercel Blob store. Vercel's own disk is wiped between requests, so it can't be used. Saving fails when either of these is true:

- No Blob store is connected to the project, so `BLOB_READ_WRITE_TOKEN` is missing.
- The connected Blob store is **public**. The app saves files as private, and a public store rejects them.

## Steps (about 2 minutes)

1. Open the **Content Voice** project on vercel.com and go to the **Storage** tab.
2. Look for a **Blob** store that is already connected.
   - If one is connected and its access is **Public**: open it, choose **Disconnect** from this project, and go to step 3.
   - If one is connected and its access is **Private**: go to step 4.
   - If none is connected: go to step 3.
3. Click **Create Database**, then **Blob**.
   - Name: `contentvoice-audio` (any name works).
   - Access: **Private**. This matters: clips are served only after the app checks who owns them.
   - Region: the one closest to Nigeria, for example Paris or Frankfurt.
   - On the "Connect project" screen, tick **Production** and **Preview**, and leave the environment variable prefix as `BLOB`.
4. Go to **Settings → Environment Variables** and confirm that `BLOB_READ_WRITE_TOKEN` is listed for Production.
5. **Redeploy.** Go to Deployments, open the latest one, and click **⋯ → Redeploy**. New variables only apply to a new deployment.

## Check that it works

1. Sign in on the live site, open Studio, and generate a short clip.
2. The clip should play with no notice under the player.
3. Open **History**: the clip should be listed and play from there.

If the notice still shows, open **Logs** in the project, filter for `generate:save`, and send the error line to the developer. The most common causes are:

| Error in the log | Fix |
|---|---|
| `BLOB_READ_WRITE_TOKEN is not set` | The store isn't connected to this environment, or you haven't redeployed since connecting it. |
| An error mentioning `access` or `private` | The store is public. Connect a private store instead (step 2). |
| `Access denied` or `invalid token` | The token belongs to a deleted store. Disconnect the old store, connect a new one, and redeploy. |
