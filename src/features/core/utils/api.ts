export const getApiUrl = (path: string): string => {
  let baseUrl = import.meta.env.VITE_API_BASE_URL || "";
  
  if (baseUrl) {
    // If baseUrl is provided but lacks a protocol, prepend https:// (or http:// for localhost)
    if (!/^https?:\/\//i.test(baseUrl)) {
      baseUrl = baseUrl.includes("localhost") || baseUrl.includes("127.0.0.1") 
        ? `http://${baseUrl}` 
        : `https://${baseUrl}`;
    }
  }
  
  // Ensure path starts with / and baseUrl doesn't end with /
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  
  const finalUrl = `${normalizedBase}${normalizedPath}`;
  
  // Validate the URL if it's absolute
  if (normalizedBase) {
    try {
      new URL(finalUrl);
    } catch (e) {
      console.error(`Invalid API URL constructed: ${finalUrl}`, e);
    }
  }
  
  return finalUrl;
};
