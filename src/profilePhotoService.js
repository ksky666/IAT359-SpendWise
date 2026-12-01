import AsyncStorage from "@react-native-async-storage/async-storage";
import { File, Directory, Paths } from "expo-file-system";

const getPhotoKey = (uid) => `@spendwise_profile_photo_${uid}`;

// Load the user's saved profile photo.
export async function loadProfilePhoto(uid) {
  if (!uid) return null;

  const fileName = await AsyncStorage.getItem(getPhotoKey(uid));

  if (!fileName) return null;

  const file = new File(Paths.document, "profilePhotos", uid, fileName);

  return file.exists ? file.uri : null;
}

// Save the profile photo permanently on the device.
export async function saveProfilePhoto(uid, imageUri) {
  if (!uid || !imageUri) {
    throw new Error("User ID and image URI are required.");
  }

  const directory = new Directory(Paths.document, "profilePhotos", uid);

  directory.create({
    idempotent: true,
    intermediates: true,
  });

  const sourceFile = new File(imageUri);

  if (!sourceFile.exists) {
    throw new Error("Profile photo not found.");
  }

  const oldFileName = await AsyncStorage.getItem(getPhotoKey(uid));

  const extension = sourceFile.extension || ".jpg";
  const fileName = `avatar_${Date.now()}${extension}`;

  const destinationFile = new File(directory, fileName);

  sourceFile.copy(destinationFile);

  await AsyncStorage.setItem(getPhotoKey(uid), fileName);

  // Remove the previous profile photo.
  if (oldFileName && oldFileName !== fileName) {
    try {
      const oldFile = new File(directory, oldFileName);

      if (oldFile.exists) {
        oldFile.delete();
      }
    } catch (error) {
      console.warn("Unable to remove old photo:", error);
    }
  }

  return destinationFile.uri;
}
