import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { collection, doc, setDoc } from "firebase/firestore";
import { ref, uploadBytes } from "firebase/storage";
import { photoPath } from "@sqc/shared";
import { db, storage } from "./firebase";

/**
 * Takes (or picks) a photo, shrinks it to about 1600 px, uploads it and creates its
 * Firestore record. Returns the photo id, or null if the user cancelled.
 */
export async function captureSitePhoto(opts: {
  orgId: string;
  projectId: string;
  uid: string;
  clientIds: string[];
  caption: string;
  source: "camera" | "library";
}): Promise<string | null> {
  const perm = opts.source === "camera" ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error("لم يتم السماح بالوصول إلى الكاميرا أو الصور.");
  const picked =
    opts.source === "camera"
      ? await ImagePicker.launchCameraAsync({ quality: 0.8, exif: false })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8 });
  if (picked.canceled || !picked.assets[0]) return null;

  const resized = await ImageManipulator.manipulateAsync(picked.assets[0].uri, [{ resize: { width: 1600 } }], {
    compress: 0.7,
    format: ImageManipulator.SaveFormat.JPEG,
  });

  let location: { lat: number; lng: number } | undefined;
  try {
    const p = await Location.requestForegroundPermissionsAsync();
    if (p.granted) {
      const pos = await Location.getLastKnownPositionAsync();
      if (pos) location = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    }
  } catch {
    // location is optional
  }

  const photoRef = doc(collection(db, "photos"));
  const path = photoPath(opts.orgId, opts.projectId, photoRef.id);
  const blob = await (await fetch(resized.uri)).blob();
  await uploadBytes(ref(storage, path), blob, { contentType: "image/jpeg" });
  await setDoc(photoRef, {
    id: photoRef.id,
    orgId: opts.orgId,
    projectId: opts.projectId,
    storagePath: path,
    caption: opts.caption,
    takenAt: Date.now(),
    takenBy: opts.uid,
    clientIds: opts.clientIds,
    clientVisible: false,
    ...(location ? { location } : {}),
  });
  return photoRef.id;
}
