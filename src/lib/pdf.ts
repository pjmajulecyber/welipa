import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

/** Plain print stylesheet shared by receipts and statements: black on white, tabular numbers. */
export const PRINT_CSS = `body{font-family:Figtree,Helvetica,Arial,sans-serif;color:#17131C;margin:32px;font-size:14px}
h1{font-size:20px;margin:0 0 4px} h2{font-size:15px;margin:20px 0 4px} .mark{display:inline-block;width:28px;height:28px;border-radius:7px;background:#4A1B4F;color:#fff;font-weight:700;text-align:center;line-height:28px;margin-right:8px;vertical-align:middle}
table{width:100%;border-collapse:collapse;margin-top:16px} th{text-align:left;font-size:12px;color:#5C5664;border-bottom:1px solid #17131C;padding:6px 4px 6px 0} td{padding:8px 4px 8px 0;border-bottom:1px solid #DDDAE1;vertical-align:top} td.v,th.v{text-align:right;font-weight:600;font-variant-numeric:tabular-nums}
.demo{border:2px dashed #855400;color:#855400;padding:8px;font-weight:700;text-align:center;margin-bottom:16px}
p.m{color:#5C5664;margin:2px 0} p.f{color:#5C5664;margin-top:24px;font-size:12px}`;

/** Creates a PDF and opens the share sheet. */
export async function sharePdf(html: string, title: string): Promise<void> {
  if (Platform.OS === 'web') {
    // WEB PREVIEW ONLY: no file sharing in the browser; open the print dialog ("Save as PDF").
    await Print.printAsync({ html });
    return;
  }
  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: title, UTI: 'com.adobe.pdf' });
  }
}
