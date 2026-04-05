/**
 * Format contact data from backend structure to frontend-friendly format
 * @param {Object} contact - Raw contact object from API
 * @returns {Object} Formatted contact object
 */
export const formatContact = (contact) => {
  // Support both ElasticSearch hits (with _source) and Mongo documents (flat fields)
  const source = contact._source || contact || {};
  
  return {
    // Original fields (for backward compatibility)
    _id: contact._id,
    _source: contact._source,
    is_saved: contact.is_saved,
    
    // Formatted fields
    initials: source.person_name
      ?.split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase() || '??',
    name: source.person_name || 'N/A',
    title: source.person_title || 'N/A',
    company: source.organization_name || 'N/A',
    companyInitials: source.organization_name
      ?.split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || '??',
    location: formatLocation(source),
    employees: source.organization_num_current_employees || 0,
    industry: source.organization_industries?.[0] || 'N/A',
    keywords: source.organization_relevant_keywords_str || 'N/A',
    emailStatus:
      source.person_email_status ||
      source.person_email_status_cd ||
      source.person_email_status_code ||
      'unknown',
    
    // Contact information
    email: source.person_email || null,
    phone: source.person_phone || null,
    
    // Social links
    linkedinUrl: source.person_linkedin_url || '#',
    organizationWebsite: source.organization_website_url || '#',
    organizationDomain: source.organization_domain || source.organization_website_url || null,
    organizationLinkedin: source.organization_linkedin_numerical_urls?.[0] || '#',
    organizationFacebook: source.organization_facebook_url || '#',
    organizationTwitter: source.organization_twitter_url || '#',
  };
};

/**
 * Format location from city and country
 * @param {Object} source - Contact source data
 * @returns {String} Formatted location string
 */
const formatLocation = (source) => {
  const city = source.person_location_city || '';
  const country = source.person_location_country || '';
  
  if (city && country) {
    return `${city}, ${country}`;
  }
  return city || country || 'N/A';
};

/**
 * Format multiple contacts
 * @param {Array} contacts - Array of raw contact objects
 * @returns {Array} Array of formatted contact objects
 */
export const formatContacts = (contacts) => {
  if (!Array.isArray(contacts)) return [];
  return contacts.map(formatContact);
};
