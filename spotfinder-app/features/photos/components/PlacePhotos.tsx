import * as ImagePicker from 'expo-image-picker';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Linking, Modal, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AccountButton } from '@/components/AccountControls';
import { Text, View } from '@/components/Themed';
import { cardShadow, fonts, radius, useTheme, type Palette } from '@/constants/theme';
import { usePlacePhotos } from '@/features/photos/hooks/usePlacePhotos';
import type { PlacePhoto, PhotoInput } from '@/features/photos/api';
import { ImageManipulator, SaveFormat, type ImageRef } from 'expo-image-manipulator';

function PhotoThumbnail({ photo, placeName, onPress, styles: s }: {
  photo: PlacePhoto; placeName: string; onPress: () => void; styles: ReturnType<typeof makeStyles>;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View photo of ${placeName} by ${photo.authorName}`}
      onPress={onPress}
      style={({ pressed }) => [s.thumbnailButton, pressed && s.dimmed]}
    >
      <View style={s.thumbnail}>
        {failed ? <Text style={s.caption}>Photo unavailable</Text> : (
          <Image source={{ uri: photo.imageUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => setFailed(true)} />
        )}
      </View>
    </Pressable>
  );
}

export default function PlacePhotos({ placeId, placeName }: {
  placeId: string; placeName: string;
}) {
  type PreparedPhoto = PhotoInput & { uri: string };
  const { photos, loading, error, refresh, upload, remove } = usePlacePhotos(placeId);
  const [pendingPhoto, setPendingPhoto] = useState<PreparedPhoto | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [operation, setOperation] = useState<'preparing' | 'uploading' | 'deleting' | null>(null);
  const preparing = operation === 'preparing';
  const uploading = operation === 'uploading';
  const deleting = operation === 'deleting';
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const busy = useRef(false);
  const mounted = useRef(false);
  const list = useRef<FlatList<PlacePhoto>>(null);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);
  const selectedIndex = photos.findIndex(({ id }) => id === selectedId);
  const selected = photos[selectedIndex];
  const selectedMapsUrl = selected?.googleMapsUri;
  const modalVisible = !!pendingPhoto || !!selected;
  const working = operation !== null;

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const close = () => {
    if (busy.current) return;
    setPendingPhoto(null);
    setSelectedId(null);
    setConfirmDelete(false);
    setActionError(null);
  };

  const openPhoto = (photoId: string) => {
    setSelectedId(photoId);
    setImageFailed(false);
    setConfirmDelete(false);
    setActionError(null);
  };

  const openCredit = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      if (mounted.current) setActionError('Could not open Google Maps. Please try again.');
    }
  };

  const choosePhoto = async () => {
    if (busy.current) return;
    busy.current = true;
    setOperation('preparing');
    setActionError(null);
    setNotice(null);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      if (result.canceled || !mounted.current) return;
      const maxBytes = 5 * 1024 * 1024;
      const context = ImageManipulator.manipulate(result.assets[0].uri, { maxWidth: 1600, maxHeight: 1600 });
      let image: ImageRef | undefined;
      let photo: PreparedPhoto;
      try {
        image = await context.renderAsync();
        const imageResult = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
        if (!imageResult.base64) throw new Error('The photo could not be prepared. Please choose it again.');
        if (imageResult.base64.length > Math.ceil(maxBytes / 3) * 4) {
          throw new Error('This photo is too large. Please choose a smaller photo.');
        }
        photo = { uri: imageResult.uri, imageBase64: imageResult.base64, width: imageResult.width, height: imageResult.height, placeName };
      } finally {
        image?.release();
        context.release();
      }
      if (mounted.current) {
        setImageFailed(false);
        setPendingPhoto(photo);
      }
    } catch (err) {
      if (mounted.current) setActionError(err instanceof Error ? err.message : 'Could not open this photo. Please try again.');
    } finally {
      busy.current = false;
      if (mounted.current) setOperation(null);
    }
  };

  const submitPhoto = async () => {
    if (!pendingPhoto || busy.current) return;
    busy.current = true;
    setOperation('uploading');
    setActionError(null);
    try {
      const { imageBase64, width, height } = pendingPhoto;
      await upload({ imageBase64, width, height, placeName });
      if (mounted.current) {
        setPendingPhoto(null);
        setNotice('Photo added.');
        list.current?.scrollToOffset({ offset: 0, animated: true });
      }
    } catch (err) {
      if (mounted.current) setActionError(err instanceof Error ? err.message : 'Could not upload the photo. Please try again.');
    } finally {
      busy.current = false;
      if (mounted.current) setOperation(null);
    }
  };

  const deletePhoto = async () => {
    if (!selected?.canDelete || busy.current) return;
    busy.current = true;
    setOperation('deleting');
    setActionError(null);
    try {
      await remove(selected.id);
      if (mounted.current) {
        setSelectedId(null);
        setConfirmDelete(false);
        setNotice('Photo removed.');
      }
    } catch (err) {
      if (mounted.current) setActionError(err instanceof Error ? err.message : 'Could not remove the photo. Please try again.');
    } finally {
      busy.current = false;
      if (mounted.current) setOperation(null);
    }
  };

  return (
    <View style={s.card}>
      <View style={s.heading}>
        <Text style={s.title}>Photos</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Add a photo of ${placeName}`}
          accessibilityState={{ disabled: working, busy: preparing }}
          disabled={working}
          onPress={() => void choosePhoto()}
          style={({ pressed }) => [s.addButton, (pressed || working) && s.dimmed]}
        >
          {preparing && <ActivityIndicator size="small" color={c.tint} />}
          <Text style={s.link}>{preparing ? 'Preparing…' : '+ Add photo'}</Text>
        </Pressable>
      </View>

      {loading && <View style={s.loading}><ActivityIndicator color={c.tint} /><Text style={s.caption}>Loading photos…</Text></View>}
      {error && <View style={s.message}>
        <Text accessibilityRole="alert" style={s.error}>{error}</Text>
        <AccountButton title="Try again" outline onPress={() => void refresh()} disabled={loading} />
      </View>}
      {!loading && !error && photos.length === 0 && <View style={s.empty}>
        <Text style={s.emptyTitle}>Share a look inside</Text>
        <Text style={s.caption}>Be the first to add a photo of this place.</Text>
      </View>}
      {photos.length > 0 && <FlatList
        ref={list}
        horizontal
        data={photos}
        keyExtractor={({ id }) => id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.photoList}
        renderItem={({ item }) => <PhotoThumbnail photo={item} placeName={placeName} styles={s} onPress={() => openPhoto(item.id)} />}
      />}
      {!modalVisible && actionError && <Text accessibilityRole="alert" style={s.error}>{actionError}</Text>}
      {notice && <Text accessibilityLiveRegion="polite" style={s.caption}>{notice}</Text>}

      <Modal visible={modalVisible} animationType="slide" presentationStyle="fullScreen" onRequestClose={close}>
        <View accessibilityViewIsModal style={[s.modal, {
          paddingTop: insets.top + 8,
          paddingBottom: insets.bottom + 16,
          paddingLeft: insets.left + 16,
          paddingRight: insets.right + 16,
        }]}>
          <View style={s.heading}>
            <Text numberOfLines={2} style={[s.title, s.modalTitle]}>{pendingPhoto ? 'Add a photo' : placeName}</Text>
            <Pressable
              accessibilityRole="button"
              disabled={working}
              accessibilityState={{ disabled: working }}
              onPress={close}
              style={({ pressed }) => [s.textButton, (pressed || working) && s.dimmed]}
            ><Text style={s.link}>{pendingPhoto ? 'Cancel' : 'Done'}</Text></Pressable>
          </View>

          <View style={s.imageContainer}>
            {imageFailed ? <Text style={s.caption}>This photo could not be displayed. Close it and try again.</Text> : (
              <Image
                key={pendingPhoto?.uri ?? selected?.id}
                accessibilityLabel={pendingPhoto ? 'Preview of your selected photo' : `Photo of ${placeName} by ${selected?.authorName}`}
                source={{ uri: pendingPhoto?.uri ?? selected?.imageUrl }}
                resizeMode="contain"
                style={s.fullImage}
                onError={() => setImageFailed(true)}
              />
            )}
          </View>

          <View style={s.footer}>
            {pendingPhoto ? <>
              <Text style={s.caption}>Your photo will be visible to other SpotFinder members.</Text>
              <AccountButton title={uploading ? 'Uploading…' : 'Upload photo'} busy={uploading} disabled={imageFailed} onPress={() => void submitPhoto()} />
            </> : selected ? <>
              {selected.source === 'google' ? <>
                <Text style={s.googleCredit}>Google Maps</Text>
                {selected.authorAttributions?.map((author, index) => (
                  <Pressable
                    key={`${author.displayName}:${index}`}
                    accessibilityRole="link"
                    accessibilityLabel={`View ${author.displayName} on Google Maps`}
                    disabled={!author.uri}
                    onPress={() => author.uri && void openCredit(author.uri)}
                    style={s.attribution}
                  >
                    {author.photoUri && <Image source={{ uri: author.photoUri }} style={s.authorAvatar} />}
                    <Text style={[s.author, author.uri ? s.link : undefined]}>{author.displayName}</Text>
                  </Pressable>
                ))}
                {selectedMapsUrl && <Pressable accessibilityRole="link" onPress={() => void openCredit(selectedMapsUrl)} style={s.textButton}>
                  <Text style={s.link}>View photo on Google Maps</Text>
                </Pressable>}
              </> : <Text style={s.author}>{selected.authorName}</Text>}
              {selected.createdAt && <Text style={s.caption}>{new Date(selected.createdAt).toLocaleDateString()}</Text>}
              {confirmDelete ? <>
                <Text style={s.error}>Delete this photo?</Text>
                <View style={s.navigation}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ disabled: deleting, busy: deleting }}
                    disabled={deleting}
                    onPress={() => void deletePhoto()}
                    style={({ pressed }) => [s.deleteButton, (pressed || deleting) && s.dimmed]}
                  >
                    {deleting && <ActivityIndicator color={c.danger} />}
                    <Text style={s.error}>{deleting ? 'Deleting…' : 'Delete photo'}</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" disabled={deleting} onPress={() => setConfirmDelete(false)} style={s.textButton}>
                    <Text style={s.link}>Keep photo</Text>
                  </Pressable>
                </View>
              </> : <View style={s.navigation}>
                <Pressable accessibilityRole="button" disabled={selectedIndex <= 0} onPress={() => openPhoto(photos[selectedIndex - 1].id)} style={[s.textButton, selectedIndex <= 0 && s.dimmed]}>
                  <Text style={s.link}>← Previous</Text>
                </Pressable>
                {selected.canDelete && <Pressable accessibilityRole="button" onPress={() => setConfirmDelete(true)} style={s.textButton}>
                  <Text style={s.error}>Delete</Text>
                </Pressable>}
                <Pressable accessibilityRole="button" disabled={selectedIndex >= photos.length - 1} onPress={() => openPhoto(photos[selectedIndex + 1].id)} style={[s.textButton, selectedIndex >= photos.length - 1 && s.dimmed]}>
                  <Text style={s.link}>Next →</Text>
                </Pressable>
              </View>}
            </> : null}
            {actionError && <Text accessibilityRole="alert" style={s.error}>{actionError}</Text>}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const makeStyles = (c: Palette) => StyleSheet.create({
  card: { padding: 12, gap: 10, borderWidth: 1, borderColor: c.border, borderRadius: radius.md, backgroundColor: c.surface, ...cardShadow },
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, backgroundColor: 'transparent' },
  title: { fontFamily: fonts.serif, fontSize: 18 },
  textButton: { minHeight: 44, minWidth: 44, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  addButton: { minHeight: 44, paddingHorizontal: 12, borderRadius: radius.sm, borderWidth: 1, borderColor: c.tint, flexDirection: 'row', alignItems: 'center', gap: 6 },
  link: { color: c.tint, fontSize: 13, fontWeight: '600' },
  caption: { color: c.muted, fontSize: 12, lineHeight: 17 },
  googleCredit: { alignSelf: 'flex-start', color: '#1F1F1F', backgroundColor: '#FFFFFF', fontSize: 12, fontWeight: '400', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  attribution: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  authorAvatar: { width: 32, height: 32, borderRadius: 16 },
  error: { color: c.danger, fontSize: 13, lineHeight: 19 },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, backgroundColor: 'transparent' },
  message: { gap: 8, backgroundColor: 'transparent' },
  empty: { padding: 20, gap: 6, alignItems: 'center', borderWidth: 1, borderStyle: 'dashed', borderColor: c.border, borderRadius: radius.sm, backgroundColor: 'transparent' },
  emptyTitle: { fontFamily: fonts.serifRegular, fontSize: 16 },
  photoList: { gap: 10, paddingBottom: 4 },
  thumbnailButton: { width: 160 },
  thumbnail: { height: 120, borderRadius: radius.sm, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: c.chip },
  modal: { flex: 1, gap: 12, backgroundColor: c.background },
  modalTitle: { flex: 1 },
  imageContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent' },
  fullImage: { width: '100%', height: '100%' },
  footer: { gap: 8, backgroundColor: 'transparent' },
  author: { fontFamily: fonts.serif, fontSize: 15 },
  navigation: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, backgroundColor: 'transparent' },
  deleteButton: { minHeight: 44, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderColor: c.danger, borderRadius: radius.sm },
  dimmed: { opacity: 0.5 },
});

