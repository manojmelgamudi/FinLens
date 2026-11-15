import { parseUPIUri, buildUPIUri, generateTransactionReference } from "../src/features/upi/utils/upiParser";
import { suggestCategory } from "../src/features/upi/utils/categorySuggest";
import { buildAppSpecificUri } from "../src/features/upi/utils/upiAppLauncher";
import { UPIVerificationService } from "../src/features/upi/services/upiVerification";
import { UPIPaymentAttempt } from "../src/features/upi/types/upi";

console.log("=== RUNNING FINLENS UPI PAY TEST SUITE ===");

let passed = 0;
let total = 0;

function assert(condition: boolean, testName: string, details?: any) {
  total++;
  if (condition) {
    console.log(`✓ [PASS] ${testName}`);
    passed++;
  } else {
    console.error(`✗ [FAIL] ${testName}`, details || "");
    throw new Error(`Test failed: ${testName}`);
  }
}

// 1. Static UPI QR without amount
const staticQR1 = "upi://pay?pa=merchant@okaxis&pn=Fresh%20Mart&mc=5411&tn=Groceries";
const res1 = parseUPIUri(staticQR1);
assert(res1.success, "1. Static UPI QR without amount parses successfully");
assert(res1.data?.pa === "merchant@okaxis", "1.1 Payee VPA extracted correctly");
assert(res1.data?.pn === "Fresh Mart", "1.2 Payee Name extracted correctly");
assert(res1.data?.mc === "5411", "1.3 MCC extracted correctly");
assert(res1.data?.isDynamic === false, "1.4 Correctly identified as Static QR");
assert(res1.data?.am === undefined, "1.5 Amount is undefined in static QR");

// 2. Static UPI QR with zero / empty amount
const staticQR2 = "upi://pay?pa=friend@paytm&pn=Rahul&am=";
const res2 = parseUPIUri(staticQR2);
assert(res2.success, "2. Static UPI QR with empty amount parses");
assert(res2.data?.isDynamic === false, "2.1 Empty amount treated as static");

// 3. Dynamic QR with fixed amount
const dynamicQR = "upi://pay?pa=swiggy@icici&pn=Swiggy&am=480.75&cu=INR&tr=TXN9876543210&tn=Order%2049281";
const res3 = parseUPIUri(dynamicQR);
assert(res3.success, "3. Dynamic QR with amount parses successfully");
assert(res3.data?.isDynamic === true, "3.1 Correctly identified as Dynamic QR");
assert(res3.data?.am === 480.75, "3.2 Dynamic amount parsed as 480.75");
assert(res3.data?.tr === "TXN9876543210", "3.3 Transaction reference parsed");
assert(res3.data?.tn === "Order 49281", "3.4 Note decoded properly");

// 4. Case-insensitivity (UPI://PAY)
const upperQR = "UPI://PAY?PA=cafe@upi&PN=Central%20Perk&AM=150.00";
const res4 = parseUPIUri(upperQR);
assert(res4.success, "4. Case-insensitive scheme parsed");
assert(res4.data?.pa === "cafe@upi", "4.1 VPA from uppercase scheme extracted");
assert(res4.data?.am === 150, "4.2 Amount from uppercase scheme extracted");

// 5. Invalid scheme rejection
const invalidScheme = "https://example.com/pay?pa=test@upi";
const res5 = parseUPIUri(invalidScheme);
assert(!res5.success, "5. Non-UPI scheme rejected");

// 6. Malformed QR (missing pa)
const missingPa = "upi://pay?pn=Store&am=100";
const res6 = parseUPIUri(missingPa);
assert(!res6.success, "6. Missing pa parameter rejected");

// 7. Invalid VPA format (missing @)
const invalidVpa = "upi://pay?pa=plain_string_without_at&am=100";
const res7 = parseUPIUri(invalidVpa);
assert(!res7.success, "7. Invalid VPA without @ rejected");

// 8. Negative amount in QR rejected
const negAmount = "upi://pay?pa=vendor@okhdfc&am=-50";
const res8 = parseUPIUri(negAmount);
assert(!res8.success, "8. Negative amount in QR rejected");

// 9. Input sanitization (strip script tags)
const xssQR = "upi://pay?pa=clean@bank&pn=<script>alert(1)</script>Store&tn=note<img src=x onerror=alert(1)>";
const res9 = parseUPIUri(xssQR);
assert(res9.success, "9. Untrusted input parsed safely");
assert(!res9.data?.pn?.includes("<script>"), "9.1 Script tags stripped from payee name");
assert(!res9.data?.tn?.includes("<img"), "9.2 HTML tags stripped from note");

// 10. Canonical URI builder
const generatedUri = buildUPIUri({
  pa: "someone@okhdfcbank",
  pn: "Ramesh Sharma",
  am: 350.5,
  tr: "FL12345XYZ",
  tn: "Dinner bill",
});
assert(generatedUri.startsWith("upi://pay?"), "10. Canonical URI starts with upi://pay?");
assert(generatedUri.includes("pa=someone%40okhdfcbank"), "10.1 Pa encoded");
assert(generatedUri.includes("am=350.50"), "10.2 Amount formatted with two decimals");
assert(generatedUri.includes("tr=FL12345XYZ"), "10.3 Transaction ref included");

// 11. Transaction Reference Generator
const ref1 = generateTransactionReference();
const ref2 = generateTransactionReference();
assert(ref1.startsWith("FL"), "11. Transaction ref starts with FL");
assert(ref1 !== ref2, "11.1 Unique references generated for separate attempts");

// 12. Smart Category Suggestion via MCC
const catFromMccFood = suggestCategory({ mc: "5812", pn: "Unknown Merchant" });
assert(catFromMccFood === "Food & Dining", "12. MCC 5812 maps to Food & Dining");

const catFromMccGroceries = suggestCategory({ mc: "5411", pn: "Store" });
assert(catFromMccGroceries === "Groceries", "12.1 MCC 5411 maps to Groceries");

const catFromMccTransport = suggestCategory({ mc: "5541", pn: "Gas" });
assert(catFromMccTransport === "Transportation", "12.2 MCC 5541 maps to Transportation");

const catFromMccBills = suggestCategory({ mc: "4814", pn: "Telecom" });
assert(catFromMccBills === "Bills & Utilities", "12.3 MCC 4814 maps to Bills & Utilities");

// 13. Smart Category Suggestion via Keyword Matching
const catFromKeywordSwiggy = suggestCategory({ pn: "Swiggy Orders", pa: "swiggy@icici" });
assert(catFromKeywordSwiggy === "Food & Dining", "13. Swiggy keyword maps to Food & Dining");

const catFromKeywordUber = suggestCategory({ pn: "Uber India", pa: "uber.ride@axis" });
assert(catFromKeywordUber === "Transportation", "13.1 Uber keyword maps to Transportation");

const catFromKeywordDmart = suggestCategory({ pn: "Avenue Supermarts DMart", pa: "dmart@hdfc" });
assert(catFromKeywordDmart === "Groceries", "13.2 DMart keyword maps to Groceries");

const catFromKeywordApollo = suggestCategory({ pn: "Apollo Pharmacy Store 402", pa: "apollo@icici" });
assert(catFromKeywordApollo === "Health & Medical", "13.3 Apollo Pharmacy keyword maps to Health & Medical");

// 14. App Specific URI Builder
const baseUri = "upi://pay?pa=store@okaxis&am=200.00&tr=FL1001";
const gpayUri = buildAppSpecificUri("gpay", baseUri);
assert(gpayUri.includes("store@okaxis") && (gpayUri.startsWith("tez://") || gpayUri.startsWith("gpay://")), "14. Google Pay URI generated");

const phonepeUri = buildAppSpecificUri("phonepe", baseUri);
assert(phonepeUri.startsWith("phonepe://pay?"), "14.1 PhonePe URI generated");

const paytmUri = buildAppSpecificUri("paytm", baseUri);
assert(paytmUri.startsWith("paytmmp://pay?"), "14.2 Paytm URI generated");

const bhimUri = buildAppSpecificUri("bhim", baseUri);
assert(bhimUri.startsWith("bhim://upi/pay?"), "14.3 BHIM URI generated");

const genericUri = buildAppSpecificUri("generic", baseUri);
assert(genericUri.startsWith("upi://pay?"), "14.4 Generic UPI URI generated");

// 15. Modular Verification Provider Architecture (Part 15)
const mockAttempt: UPIPaymentAttempt = {
  id: "test_attempt_1",
  paymentRef: "FLTESTREF01",
  qrData: res3.data!,
  amount: 480.75,
  note: "Dinner",
  category: "Food & Dining",
  status: "USER_CONFIRMED",
  appChosen: "Google Pay",
  initiatedAt: Date.now(),
  updatedAt: Date.now(),
  isVerified: false,
};

const verifyCheck = await UPIVerificationService.checkStatus(mockAttempt);
assert(verifyCheck.verified === false, "15. Unverified QR marked verified: false");
assert(verifyCheck.source.includes("Manual User Confirmation") || verifyCheck.source.includes("Gateway"), "15.1 Source clearly declared");
assert(verifyCheck.message.includes("User Confirmed"), "15.2 Message clarifies User Confirmed distinction");

console.log(`\n🎉 ALL ${passed}/${total} UPI PAY UNIT TESTS PASSED WITH 100% SUCCESS!\n`);

