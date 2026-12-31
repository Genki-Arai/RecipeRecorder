import { Directory, File, Paths } from 'expo-file-system';

// iOSではアプリ更新時に保存先の絶対パスが変わるため、DBにはファイル名だけを保存する
const photoDirectory = () => new Directory(Paths.document, 'photos');

export const photoUri = (name: string) => new File(photoDirectory(), name).uri;

/** 選択した写真は一時領域にあるので、消えない場所へコピーする */
export async function savePhoto(sourceUri: string): Promise<string> {
  const directory = photoDirectory();
  directory.create({ idempotent: true, intermediates: true });
  const source = new File(sourceUri);
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${source.extension || '.jpg'}`;
  await source.copy(new File(directory, name));
  return name;
}

export function deletePhotoFile(name: string) {
  try {
    const file = new File(photoDirectory(), name);
    if (file.exists) file.delete();
  } catch (error) {
    // 記録自体は削除済み。残ったファイルは表示に影響しない
    console.warn('写真ファイルを削除できませんでした', error);
  }
}
