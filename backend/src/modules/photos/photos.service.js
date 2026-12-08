import { randomUUID } from 'node:crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { getDownloadURL } from 'firebase-admin/storage';
import { queryPlaceDetails } from '../../integrations/google/google.client.js';
import { serialize } from '../../utils/firestore.js';
import { badRequest, text, validId } from '../../utils/validation.js';

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const PAGE_SIZE = 20;
const FRAME_MARKERS = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

function jpegDimensions(buffer) {
  let offset = 2;
  while (offset + 4 < buffer.length) {
    if (buffer[offset++] !== 0xff) return null;
    while (buffer[offset] === 0xff) offset++;
    const marker = buffer[offset++];
    if (marker === 0xda || marker === 0xd9) return null;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) continue;
    if (offset + 2 > buffer.length) return null;
    const length = buffer.readUInt16BE(offset);
    if (length < 2 || offset + length > buffer.length) return null;
    if (FRAME_MARKERS.has(marker)) {
      if (length < 11) return null;
      return { height: buffer.readUInt16BE(offset + 3), width: buffer.readUInt16BE(offset + 5) };
    }
    offset += length;
  }
  return null;
}

function decodePhoto(body) {
  const { imageBase64, width, height } = body ?? {};
  if (!Number.isInteger(width) || !Number.isInteger(height) ||
    width < 1 || height < 1 || width > 4096 || height > 4096) {
    throw badRequest('Provide a photo with valid dimensions up to 4096 pixels.');
  }
  if (typeof imageBase64 !== 'string' || !imageBase64.length ||
    imageBase64.length > Math.ceil(MAX_PHOTO_BYTES / 3) * 4) {
    throw badRequest('Choose a photo smaller than 5 MB.');
  }
  if (imageBase64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(imageBase64)) {
    throw badRequest('The photo could not be read. Please choose it again.');
  }
  const buffer = Buffer.from(imageBase64, 'base64');
  if (buffer.length > MAX_PHOTO_BYTES) throw badRequest('Choose a photo smaller than 5 MB.');
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8 ||
    buffer[2] !== 0xff || buffer.at(-2) !== 0xff || buffer.at(-1) !== 0xd9) {
    throw badRequest('The photo must be a JPEG image. Please choose it again.');
  }
  const dimensions = jpegDimensions(buffer);
  if (!dimensions || dimensions.width !== width || dimensions.height !== height) {
    throw badRequest('The photo dimensions could not be verified. Please choose it again.');
  }
  return { buffer, width, height };
}

export function createPhotosService(db, users, getBucket, downloadUrl = getDownloadURL, lookupPlace = queryPlaceDetails) {
  const collection = (placeId) => db.collection('places').doc(placeId).collection('photos');
  const userPhotos = (uid) => db.collection('users').doc(uid).collection('photos');
  const indexing = new Map();
  const filePath = (placeId, photoId) => `place-photos/${placeId}/${photoId}.jpg`;
  const present = (doc, viewerId) => {
    const { storagePath, ...photo } = serialize(doc);
    return { ...photo, canDelete: photo.userId === viewerId };
  };

  async function listPhotos(placeId, viewerId, after) {
    validId(placeId);
    let query = collection(placeId).orderBy('createdAt', 'desc').limit(PAGE_SIZE + 1);
    if (after !== undefined) {
      validId(after);
      const cursor = await collection(placeId).doc(after).get();
      if (!cursor.exists) {
        throw badRequest('The photos have changed. Please try again.');
      }
      query = query.startAfter(cursor);
    }
    const snapshot = await query.get();
    const page = snapshot.docs.slice(0, PAGE_SIZE);
    return {
      photos: page.map((doc) => present(doc, viewerId)),
      nextCursor: snapshot.docs.length > PAGE_SIZE ? page.at(-1).id : null,
    };
  }

  function ensureUserPhotoIndex(user) {
    if (indexing.has(user.uid)) return indexing.get(user.uid);
    const operation = (async () => {
      const profile = await users.ensureProfile(user);
      if ((await profile.get()).data()?.photoIndexVersion === 1) return;
      // Copy uploads from before the personal feed existed. This runs once for
      // existing accounts; new accounts and uploads already maintain this index.
      const snapshot = await db.collectionGroup('photos').get();
      const legacy = snapshot.docs.filter((doc) => {
        const data = doc.data();
        return data.userId === user.uid && doc.ref.path === `places/${data.placeId}/photos/${doc.id}`;
      });
      for (let offset = 0; offset < legacy.length; offset += 100) {
        const refs = legacy.slice(offset, offset + 100).map((doc) => doc.ref);
        await db.runTransaction(async (transaction) => {
          const current = await transaction.getAll(...refs);
          for (const doc of current) {
            if (doc.exists && doc.data().userId === user.uid) {
              transaction.set(userPhotos(user.uid).doc(doc.id), doc.data(), { merge: true });
            }
          }
        });
      }
      await profile.set({ photoIndexVersion: 1 }, { merge: true });
    })().finally(() => indexing.delete(user.uid));
    indexing.set(user.uid, operation);
    return operation;
  }

  async function photoPlaceNames(uid, docs) {
    const missing = [...new Set(docs.filter((doc) => !doc.data().placeName).map((doc) => doc.data().placeId))];
    const entries = await Promise.all(missing.map(async (placeId) => {
      const place = db.collection('places').doc(placeId);
      const [metadata, review, bookmark] = await db.getAll(
        place,
        db.collection('users').doc(uid).collection('reviews').doc(placeId),
        db.collection('users').doc(uid).collection('bookmarks').doc(placeId),
      );
      const cached = metadata.data()?.placeName || review.data()?.placeName || bookmark.data()?.placeName;
      if (cached) return [placeId, cached];
      try {
        const details = await lookupPlace(placeId);
        const placeName = details.displayName?.text;
        if (placeName) {
          await place.set({ placeId, placeName }, { merge: true });
          return [placeId, placeName];
        }
      } catch {
        // The image remains available while its place name cannot be retrieved.
      }
      return [placeId, 'Place'];
    }));
    return new Map(entries);
  }

  async function listUserPhotos(user, after) {
    await ensureUserPhotoIndex(user);
    let query = userPhotos(user.uid).orderBy('createdAt', 'desc').limit(PAGE_SIZE + 1);
    if (after !== undefined) {
      validId(after);
      const cursor = await userPhotos(user.uid).doc(after).get();
      if (!cursor.exists) throw badRequest('The photos have changed. Please try again.');
      query = query.startAfter(cursor);
    }
    const snapshot = await query.get();
    const page = snapshot.docs.slice(0, PAGE_SIZE);
    const names = await photoPlaceNames(user.uid, page);
    return {
      photos: page.map((doc) => ({ ...present(doc, user.uid), placeName: doc.data().placeName || names.get(doc.data().placeId) || 'Place' })),
      nextCursor: snapshot.docs.length > PAGE_SIZE ? page.at(-1).id : null,
    };
  }

  async function uploadPhoto(user, placeId, body) {
    validId(placeId);
    const { buffer, width, height } = decodePhoto(body);
    const placeName = text(body?.placeName, 'Place name', 200, true);
    const bucket = getBucket();
    const profileRef = await users.ensureProfile(user);
    const profile = await profileRef.get();
    const ref = collection(placeId).doc();
    const storagePath = filePath(placeId, ref.id);
    const file = bucket.file(storagePath);
    let stored = false;
    try {
      await file.save(buffer, {
        resumable: false,
        preconditionOpts: { ifGenerationMatch: 0 },
        metadata: {
          contentType: 'image/jpeg',
          cacheControl: 'private, max-age=3600',
          metadata: { firebaseStorageDownloadTokens: randomUUID() },
        },
      });
      stored = true;
      const imageUrl = await downloadUrl(file);
      const photo = {
        placeId, userId: user.uid,
        authorName: profile.data()?.displayName || 'SpotFinder member',
        imageUrl, storagePath, width, height,
        createdAt: FieldValue.serverTimestamp(),
        ...(placeName ? { placeName } : {}),
      };
      const batch = db.batch();
      batch.create(ref, photo);
      batch.create(userPhotos(user.uid).doc(ref.id), photo);
      if (placeName) batch.set(db.collection('places').doc(placeId), { placeId, placeName }, { merge: true });
      await batch.commit();
    } catch (error) {
      if (stored) {
        await file.delete({ ignoreNotFound: true }).catch((cleanupError) => {
          console.warn('Could not remove a photo after its upload failed.', cleanupError);
        });
      }
      throw error;
    }
    // Once the record exists, a failed response read must not remove its image.
    return present(await ref.get(), user.uid);
  }

  async function deletePhoto(userId, placeId, photoId) {
    validId(placeId);
    validId(photoId);
    const ref = collection(placeId).doc(photoId);
    const ownRef = userPhotos(userId).doc(photoId);
    const snapshot = await ref.get();
    if (!snapshot.exists) {
      const own = await ownRef.get();
      if (own.data()?.placeId === placeId) await ownRef.delete();
      return;
    }
    if (snapshot.data().userId !== userId) {
      throw Object.assign(new Error('You can only delete photos you uploaded.'), { status: 403 });
    }
    await getBucket().file(filePath(placeId, photoId)).delete({ ignoreNotFound: true });
    const batch = db.batch();
    batch.delete(ref);
    batch.delete(ownRef);
    await batch.commit();
  }

  return { listPhotos, listUserPhotos, uploadPhoto, deletePhoto };
}
