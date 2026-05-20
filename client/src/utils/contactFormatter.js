export const isValidUrl = (url) => {
  if (!url || url === '#' || url === '') return false;
  try {
    const parsed = new URL(url);
    return !!parsed.hostname;
  } catch {
    return false;
  }
};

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
    name: source.person_name || 'Not Available',
    title: source.person_title || 'Not Available',
    company: source.organization_name || 'Not Available',
    companyInitials: source.organization_name
      ?.split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || '??',
    location: formatLocation(source),
    postalCode: source.company_postal_code || source.company_zip || source.organization_hq_location_postal_code || '',
    // Raw location fields for client-side filtering (ES flat fields + nested fallbacks)
    _locationCity: source.company_city || source.organization_hq_location_city || '',
    _locationState: source.company_state || source.organization_hq_location_state || '',
    _locationCountry: source.company_country || source.organization_hq_location_country || '',
    _locationPostalCode: source.company_postal_code || source.company_zip || source.organization_hq_location_postal_code || '',
    _locationCityWithStateOrCountry: source.organization_hq_location_city_with_state_or_country || '',
    _locationStateWithCountry: source.organization_hq_location_state_with_country || '',
    employees: source.organization_num_current_employees || 0,
    industry: source.organization_industries?.[0] || 'Not Available',
    keywords: source.organization_relevant_keywords_str || 'Not Available',
    emailStatus:
      source.person_email_status ||
      source.person_email_status_cd ||
      source.person_email_status_code ||
      'unknown',
    
    // Contact information
    email: source.person_email || null,
    phone: source.person_phone || null,
    
    // Social links
    linkedinUrl: source.person_linkedin_url || null,
    organizationWebsite: source.organization_website_url || null,
    organizationDomain: source.organization_domain || source.organization_website_url || null,
    organizationLinkedin: source.organization_linkedin_numerical_urls?.[0] || null,
    organizationFacebook: source.organization_facebook_url || null,
    organizationTwitter: source.organization_twitter_url || null,
  };
};

/**
 * Format company data from backend structure to frontend-friendly format
 * @param {Object} company - Raw company object from API
 * @returns {Object} Formatted company object
 */
export const formatCompany = (company) => {
  // Support both ElasticSearch hits (with _source) and Mongo documents (flat fields)
  const source = company._source || company || {};
  
  // Extract profile image URL (check multiple possible fields)
  const avatarUrl = source.organization_image_url || 
                    source.organization_logo_url || 
                    source.company_logo || 
                    null;

  return {
    // Original fields (for backward compatibility)
    _id: company._id,
    _source: company._source,
    is_saved: company.is_saved,
    
    // Profile image (if available)
    avatarUrl,
    
    // Formatted fields for companies
    initials: source.organization_name
      ?.split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase() || '??',
    name: source.organization_name || 'Not Available',
    title: '', // Companies don't have individual titles
    company: source.organization_name || 'Not Available',
    companyInitials: source.organization_name
      ?.split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || '??',
    location: formatLocation(source),
    postalCode: source.organization_hq_location_postal_code || '',
    // Raw location fields for client-side filtering
    _locationCity: source.organization_hq_location_city || '',
    _locationState: source.organization_hq_location_state || '',
    _locationCountry: source.organization_hq_location_country || '',
    _locationPostalCode: source.organization_hq_location_postal_code || '',
    _locationCityWithStateOrCountry: source.organization_hq_location_city_with_state_or_country || '',
    _locationStateWithCountry: source.organization_hq_location_state_with_country || '',
    employees: source.organization_num_current_employees || 0,
    industry: source.organization_industries?.[0] || 'Not Available',
    keywords: source.organization_relevant_keywords_str || 'Not Available',
    emailStatus: 'unknown', // Companies don't have individual email status
    
    // Company-specific fields
    email: null, // Companies don't have individual emails
    phone: null, // Companies don't have individual phones
    
    // Social links
    linkedinUrl: source.organization_linkedin_url || null,
    organizationWebsite: source.organization_website_url || null,
    organizationDomain: source.organization_domain || source.organization_website_url || null,
    organizationLinkedin: source.organization_linkedin_numerical_urls?.[0] || null,
    organizationFacebook: source.organization_facebook_url || null,
    organizationTwitter: source.organization_twitter_url || null,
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
  
  return postalCode || 'Not Available';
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
