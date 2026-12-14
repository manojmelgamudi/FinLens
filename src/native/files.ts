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
    const lowerName = filename.toLowerCase();
    const mimeType = lowerName.endsWith('.json')
      ? 'application/json'
      : lowerName.endsWith('.csv')
        ? 'text/csv;charset=utf-8'
        : 'text/plain';
    const blob = new Blob([data], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return `blob:${filename}`;
  }
}
