import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Sharing from 'expo-sharing';
import {
  EncodingType,
  StorageAccessFramework,
  readAsStringAsync,
  writeAsStringAsync,
} from 'expo-file-system/legacy';

const SAF_DIR_KEY = 'costmydish.downloads.safDirectoryUri';

export class DownloadCancelledError extends Error {
  constructor() {
    super('Download cancelled');
    this.name = 'DownloadCancelledError';
  }
}

async function getAndroidDownloadsDir() {
  const cached = await AsyncStorage.getItem(SAF_DIR_KEY);
  if (cached) return cached;

  const permissions = await StorageAccessFramework.requestDirectoryPermissionsAsync();
  if (!permissions.granted || !permissions.directoryUri) {
    throw new DownloadCancelledError();
  }
  await AsyncStorage.setItem(SAF_DIR_KEY, permissions.directoryUri);
  return permissions.directoryUri;
}

async function saveViaSaf({ filename, mimeType, contents, encoding }) {
  let directoryUri = await getAndroidDownloadsDir();
  try {
    const fileUri = await StorageAccessFramework.createFileAsync(directoryUri, filename, mimeType);
    await writeAsStringAsync(fileUri, contents, { encoding });
    return { uri: fileUri, method: 'saf' };
  } catch (firstError) {
    // Cached folder may be stale — ask again once
    await AsyncStorage.removeItem(SAF_DIR_KEY);
    directoryUri = await getAndroidDownloadsDir();
    const fileUri = await StorageAccessFramework.createFileAsync(directoryUri, filename, mimeType);
    await writeAsStringAsync(fileUri, contents, { encoding });
    return { uri: fileUri, method: 'saf' };
  }
}

async function saveViaShare({ uri, mimeType, UTI, dialogTitle }) {
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error('Saving files is not available on this device.');
  }
  await Sharing.shareAsync(uri, { mimeType, UTI, dialogTitle });
  return { uri, method: 'share' };
}

/**
 * Save a local file:// URI to the device.
 * Android: write into a user-picked Downloads folder (remembered).
 * iOS: system share sheet (Save to Files).
 */
export async function downloadLocalFile({
  uri,
  filename,
  mimeType,
  UTI,
  dialogTitle = 'Download',
}) {
  if (Platform.OS === 'android') {
    const encoding = mimeType?.startsWith('text/') || mimeType === 'text/csv'
      ? EncodingType.UTF8
      : EncodingType.Base64;
    const contents = await readAsStringAsync(uri, { encoding });
    try {
      return await saveViaSaf({ filename, mimeType, contents, encoding });
    } catch (e) {
      if (e instanceof DownloadCancelledError) throw e;
      // Fall back to share sheet if SAF write fails
      return saveViaShare({ uri, mimeType, UTI, dialogTitle });
    }
  }

  return saveViaShare({ uri, mimeType, UTI, dialogTitle });
}

/** Write string contents to a temp cache file, then download/save it. */
export async function downloadTextFile({
  contents,
  filename,
  mimeType = 'text/csv',
  UTI = 'public.comma-separated-values-text',
  dialogTitle = 'Download',
}) {
  const { File, Paths } = await import('expo-file-system');
  const file = new File(Paths.cache, filename);
  file.create({ overwrite: true });
  file.write(contents);

  if (Platform.OS === 'android') {
    try {
      return await saveViaSaf({
        filename,
        mimeType,
        contents,
        encoding: EncodingType.UTF8,
      });
    } catch (e) {
      if (e instanceof DownloadCancelledError) throw e;
      return saveViaShare({ uri: file.uri, mimeType, UTI, dialogTitle });
    }
  }

  return saveViaShare({ uri: file.uri, mimeType, UTI, dialogTitle });
}
