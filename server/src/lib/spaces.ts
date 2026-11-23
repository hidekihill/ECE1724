// File storage for attachments: DigitalOcean Spaces, which speaks the same API as Amazon S3.
//
// Files never pass through our server. The backend only hands out short-lived signed links,
// and the browser uploads to / downloads from Spaces directly with them.
//
// Settings come from .env (see .env.example): SPACES_REGION, SPACES_BUCKET, SPACES_KEY, SPACES_SECRET.
import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// How long an upload or download link stays valid.
export const LINK_LIFETIME_SECONDS = 5 * 60;

let client: S3Client | undefined;

// Read a required setting, with a clear error when .env is incomplete.
function setting(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set. Add the Spaces settings to .env (see .env.example).`);
  }
  return value;
}

// Created on first use, so the server still starts when Spaces is not configured yet.
function getClient(): S3Client {
  client ??= new S3Client({
    // Spaces ignores the AWS region; the Spaces region is part of the endpoint instead.
    region: "us-east-1",
    endpoint: process.env.SPACES_ENDPOINT ?? `https://${setting("SPACES_REGION")}.digitaloceanspaces.com`,
    credentials: { accessKeyId: setting("SPACES_KEY"), secretAccessKey: setting("SPACES_SECRET") },
    // Only add checksums when a request requires them. The extra checksum headers the SDK
    // adds by default are not understood by Spaces and break signed upload links.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return client;
}

function bucket(): string {
  return setting("SPACES_BUCKET");
}

function expiry(): Date {
  return new Date(Date.now() + LINK_LIFETIME_SECONDS * 1000);
}

// A link the browser can PUT one file to. The file type and size are part of the signature,
// so the link only works for the file that was requested.
async function createUploadUrl(key: string, fileType: string, fileSize: number) {
  const command = new PutObjectCommand({
    Bucket: bucket(),
    Key: key,
    ContentType: fileType,
    ContentLength: fileSize,
  });
  const url = await getSignedUrl(getClient(), command, {
    expiresIn: LINK_LIFETIME_SECONDS,
    signableHeaders: new Set(["content-type", "content-length"]),
  });
  return { url, expiresAt: expiry() };
}

// A link the browser can download the file from, saved under its original name.
async function createDownloadUrl(key: string, fileName: string) {
  const command = new GetObjectCommand({
    Bucket: bucket(),
    Key: key,
    // filename*= is the standard way to send names with spaces or non-English letters.
    ResponseContentDisposition: `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
  });
  const url = await getSignedUrl(getClient(), command, { expiresIn: LINK_LIFETIME_SECONDS });
  return { url, expiresAt: expiry() };
}

// Size and type of a stored file, or null when it is not in Spaces.
async function getFileInfo(key: string): Promise<{ size: number; type: string | undefined } | null> {
  try {
    const head = await getClient().send(new HeadObjectCommand({ Bucket: bucket(), Key: key }));
    return { size: head.ContentLength ?? 0, type: head.ContentType };
  } catch (err) {
    const status = (err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
    if (status === 404) {
      return null;
    }
    throw err;
  }
}

// Deleting a file that is already gone is not an error in Spaces.
async function deleteFile(key: string) {
  await getClient().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
}

// Delete every file whose key starts with prefix. Returns how many were deleted.
async function deleteFilesWithPrefix(prefix: string): Promise<number> {
  let deleted = 0;
  let token: string | undefined;

  // Spaces lists and deletes at most 1000 files per request, so go page by page.
  do {
    const page = await getClient().send(
      new ListObjectsV2Command({ Bucket: bucket(), Prefix: prefix, ContinuationToken: token }),
    );
    const keys = (page.Contents ?? []).flatMap((file) => (file.Key ? [{ Key: file.Key }] : []));

    if (keys.length > 0) {
      await getClient().send(new DeleteObjectsCommand({ Bucket: bucket(), Delete: { Objects: keys } }));
      deleted += keys.length;
    }

    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);

  return deleted;
}

// Grouped in one object so tests can swap in fakes without calling real Spaces.
export const spaces = {
  createUploadUrl,
  createDownloadUrl,
  getFileInfo,
  deleteFile,
  deleteFilesWithPrefix,
};
