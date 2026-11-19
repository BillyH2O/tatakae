import * as WebBrowser from 'expo-web-browser';

import { LEGAL_URLS, type LegalDoc } from '../config/legal';

/** Opens the Privacy Policy or the Terms of Use in the in-app browser. */
export async function openLegalDoc(doc: LegalDoc): Promise<void> {
  try {
    await WebBrowser.openBrowserAsync(LEGAL_URLS[doc]);
  } catch {
    // A browser already open, or none available: nothing to recover, the link stays tappable.
  }
}
