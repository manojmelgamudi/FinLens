import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { isNativeApp } from './platform';

export async function writeTextFile(filename: string, data: string): Promise<string> {
  if (isNativeApp()) {
    const result = await Filesystem.writeFile({
      path: filename,
      data: data,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
    });
    return result.uri;
  } else {
    // Web fallback using standard blob download
    const blob = new Blob([data], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return `blob:${filename}`;
  }
}
