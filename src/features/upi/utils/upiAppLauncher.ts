import { UPIAppOption } from "../types/upi";

export const UPI_APPS: UPIAppOption[] = [
  {
    id: "generic",
    name: "Any UPI App (OS Chooser)",
    color: "#0284c7",
    isGeneric: true,
  },
  {
    id: "gpay",
    name: "Google Pay",
    packageName: "com.google.android.apps.nbu.paisa.user",
    color: "#4285F4",
  },
  {
    id: "phonepe",
    name: "PhonePe",
    packageName: "com.phonepe.app",
    color: "#5f259f",
  },
  {
    id: "paytm",
    name: "Paytm",
    packageName: "net.one97.paytm",
    color: "#00b9f5",
  },
  {
    id: "bhim",
    name: "BHIM",
    packageName: "in.org.npci.upiapp",
    color: "#0078d4",
  },
];

/**
 * Detects whether the current device is running iOS.
 */
export function isIOSDevice(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
}

/**
 * Detects whether the current device is running Android.
 */
export function isAndroidDevice(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  return /Android/i.test(navigator.userAgent);
}

/**
 * Builds the application-specific deep-link URL from the standard UPI payload.
 */
export function buildAppSpecificUri(appId: UPIAppOption["id"], baseUpiUri: string): string {
  const queryPart = baseUpiUri.replace(/^upi:\/\/pay\??/i, "");

  switch (appId) {
    case "phonepe":
      return `phonepe://pay?${queryPart}`;
    case "paytm":
      return `paytmmp://pay?${queryPart}`;
    case "gpay":
      // Google Pay deep links on Android & iOS
      return isIOSDevice() ? `gpay://upi/pay?${queryPart}` : `tez://upi/pay?${queryPart}`;
    case "bhim":
      return `bhim://upi/pay?${queryPart}`;
    case "generic":
    default:
      return `upi://pay?${queryPart}`;
  }
}

/**
 * Launches the selected UPI payment application using browser-safe deep linking.
 */
export async function launchUPIApp(
  appId: UPIAppOption["id"],
  baseUpiUri: string
): Promise<{ success: boolean; uri: string; error?: string }> {
  try {
    const targetUri = buildAppSpecificUri(appId, baseUpiUri);

    // Create a temporary hidden link element for robust browser handling
    const anchor = document.createElement("a");
    anchor.href = targetUri;
    anchor.style.display = "none";
    document.body.appendChild(anchor);

    // Trigger click to invoke deep link
    anchor.click();

    setTimeout(() => {
      try {
        if (anchor.parentNode) {
          document.body.removeChild(anchor);
        }
      } catch (e) {}
    }, 1000);

    return { success: true, uri: targetUri };
  } catch (err: any) {
    console.error("[upiAppLauncher] Failed to launch UPI app:", err);
    return {
      success: false,
      uri: baseUpiUri,
      error: err?.message || "Failed to launch payment app.",
    };
  }
}

/**
 * Copies the merchant UPI ID and amount to clipboard with fallback.
 */
export async function copyPaymentDetailsToClipboard(
  pa: string,
  amount: number,
  pn?: string
): Promise<boolean> {
  const textToCopy = `UPI ID: ${pa}\nAmount: ₹${amount.toFixed(2)}${pn ? `\nMerchant: ${pn}` : ""}`;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(textToCopy);
      return true;
    } else {
      const textarea = document.createElement("textarea");
      textarea.value = textToCopy;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      return true;
    }
  } catch (e) {
    console.warn("Could not copy payment details:", e);
    return false;
  }
}

