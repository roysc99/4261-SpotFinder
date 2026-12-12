import { randomUUID } from 'node:crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { getDownloadURL } from 'firebase-admin/storage';
import { serialize } from '../../utils/firestore.js';
import { badRequest, text, validId } from '../../utils/validation.js';
import { queryPlacePhotos } from '../../integrations/google/google.client.js';

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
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

export function createPhotosService(db, users, getBucket, downloadUrl = getDownloadURL) {
  const collection = (placeId) => db.collection('places').doc(placeId).collection('photos');
  const userPhotos = (uid) => db.collection('users').doc(uid).collection('photos');
  const filePath = (placeId, photoId) => `place-photos/${placeId}/${photoId}.jpg`;
  const present = (doc, viewerId) => {
    const { storagePath, ...photo } = serialize(doc);
    return { ...photo, canDelete: photo.userId === viewerId };
  };

  async function listPhotos(placeId, viewerId) {
    validId(placeId);
    const [snapshot, googlePhotos] = await Promise.all([
      collection(placeId).orderBy('createdAt', 'desc').get(),
      queryPlacePhotos(placeId).catch((error) => {
        console.warn('Could not load Google Places photos.', error);
        return [];
      }),
    ]);
    return [...snapshot.docs.map((doc) => present(doc, viewerId)), ...googlePhotos];
  }

  async function listUserPhotos(userId) {
    const snapshot = await userPhotos(userId).orderBy('createdAt', 'desc').get();
    return snapshot.docs.map((doc) => ({
      ...present(doc, userId),
      placeName: doc.data().placeName || 'Place',
    }));
  }

  async function uploadPhoto(user, placeId, body) {
    validId(placeId);
    const { buffer, width, height } = decodePhoto(body);
    const placeName = text(body?.placeName, 'Place name', 200);
    const bucket = getBucket();
    const profileRef = await users.ensureProfile(user);
    const profile = await profileRef.get();
    const ref = collection(placeId).doc();
    const storagePath = filePath(placeId, ref.id);
    const file = bucket.file(storagePath);
    await file.save(buffer, {
      resumable: false,
      metadata: {
        contentType: 'image/jpeg',
        cacheControl: 'private, max-age=3600',
        metadata: { firebaseStorageDownloadTokens: randomUUID() },
      },
    });
    try {
      const imageUrl = await downloadUrl(file);
      const photo = {
        placeId, userId: user.uid,
        authorName: profile.data()?.displayName || 'SpotFinder member',
        imageUrl, storagePath, width, height,
        createdAt: FieldValue.serverTimestamp(),
        placeName,
      };
      const batch = db.batch();
      batch.create(ref, photo);
      batch.create(userPhotos(user.uid).doc(ref.id), photo);
      batch.set(db.collection('places').doc(placeId), { placeId, placeName }, { merge: true });
      await batch.commit();
    } catch (error) {
      await file.delete({ ignoreNotFound: true }).catch((cleanupError) => {
        console.warn('Could not remove a photo after its upload failed.', cleanupError);
      });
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
    if (!snapshot.exists) return;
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
