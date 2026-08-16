/**
 * Configuration for the FinLens Native Feedback integration with Google Forms.
 * 
 * IMPORTANT: You must update these values with the actual endpoints and entry IDs
 * from your Google Form before submissions will work.
 */
export const feedbackConfig = {
  // The action URL from the Google Form (e.g. https://docs.google.com/forms/d/e/.../formResponse)
  GOOGLE_FORM_ACTION_URL: "https://docs.google.com/forms/d/e/1FAIpQLScJwhxoxi0PYwwOyGrKuYeN2Lm0shMg4R9pX2MCeWM0sNinYw/formResponse",
  
  // Entry IDs for each field in the Google Form
  ENTRY_IDS: {
    FEEDBACK_TYPE: "entry.1430483245",       // 1. What would you like to share?
    AREA: "entry.1061492366",                // 2. Which part of FinLens is this about?
    FEEDBACK_MESSAGE: "entry.1334232999",    // 3. Tell us more
    RATING: "entry.2018568946",              // 4. How would you rate your FinLens experience?
    CONTACT_PERMISSION: "entry.1493799922",  // 5. Can we contact you about this feedback?
    EMAIL: "entry.35025803",               // 6. Email address
    APP_VERSION: "",         // e.g. "entry.123456789"
    PLATFORM: ""             // e.g. "entry.123456789"
  }
};
