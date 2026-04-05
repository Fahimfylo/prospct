export const getCompanyLogo = (websiteUrl) => {
  // 1. Filter out null, empty, or dummy values
  if (!websiteUrl || 
      ['#', '', 'null', 'undefined'].includes(String(websiteUrl).trim().toLowerCase())
  ) return null;

  // 2. Clean the URL (remove protocol, www, and path)
  const domain = String(websiteUrl)
    .toLowerCase()
    .replace(/^(https?:\/\/)?(www\.)?/, '')
    .split(/[/?# ]/)[0]; // Split at /, ?, #, or space to get just the domain

  // 3. Simple validation: a real domain must have a dot (.)
  if (!domain.includes('.') || domain.length < 4) return null;

  // 4. Use the free Clearbit Logo API
  return `https://logo.clearbit.com/${domain}`;
};
