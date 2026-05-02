/**
 * Format contact data from backend structure to frontend-friendly format
 * @param {Object} contact - Raw contact object from API
 * @returns {Object} Formatted contact object
 */
export const formatContact = (contact) => {
  // Support both ElasticSearch hits (with _source) and Mongo documents (flat fields)
  const source = contact._source || contact || {};
  
  // Extract profile image URL (check multiple possible fields)
  const avatarUrl = source.person_image_url || 
                      source.profile_image_url || 
                      source.linkedin_profile_image || 
                      source.photo_url || 
                      null;

  return {
    // Original fields (for backward compatibility)
    _id: contact._id,
    _source: contact._source,
    is_saved: contact.is_saved,
    
    // Profile image (if available from LinkedIn or other sources)
    avatarUrl,
    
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
    // Raw location fields for client-side filtering (ES flat fields + nested fallbacks)
    _locationCity: source.company_city || source.organization_hq_location_city || '',
    _locationState: source.company_state || source.organization_hq_location_state || '',
    _locationCountry: source.company_country || source.organization_hq_location_country || '',
    _locationPostalCode: source.company_postal_code || source.company_zip || source.organization_hq_location_postal_code || '',
    _locationCityWithStateOrCountry: source.organization_hq_location_city_with_state_or_country || '',
    _locationStateWithCountry: source.organization_hq_location_state_with_country || '',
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
  // Use organization HQ location fields (company location) with ES flat field fallbacks
  const city = source.company_city || source.organization_hq_location_city || '';
  const state = source.company_state || source.organization_hq_location_state || '';
  const country = source.company_country || source.organization_hq_location_country || '';
  const postalCode = source.company_postal_code || source.company_zip || source.organization_hq_location_postal_code || '';
  const cityWithStateOrCountry = source.organization_hq_location_city_with_state_or_country || '';
  const stateWithCountry = source.organization_hq_location_state_with_country || '';
  
  // Build display string: prefer combined field, then build from parts
  if (cityWithStateOrCountry) return cityWithStateOrCountry;
  if (stateWithCountry) return stateWithCountry;
  
  const parts = [city, state, country].filter(Boolean);
  if (parts.length > 0) return parts.join(', ');
  
  return postalCode || 'N/A';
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
