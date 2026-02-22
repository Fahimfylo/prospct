export const getCompanyLogo = (websiteUrl) => {
  // 1. Filter out null, empty, or dummy values like '#'
  if (!websiteUrl || websiteUrl.trim() === '#' || websiteUrl.trim() === '') return null;

  // 2. Clean the URL (remove protocol, www, and path)
  const domain = websiteUrl
    .toLowerCase()
    .replace(/^(https?:\/\/)?(www\.)?/, '')
    .split(/[/?#]/)[0]; // Split at /, ?, or # to get just the domain

  // 3. Simple validation: a real domain must have a dot (.)
  if (!domain.includes('.') || domain.length < 4) return null;

  // 4. Use the free Hunter.io Logo API
  return `https://logo.hunter.io/${domain}`;
};
