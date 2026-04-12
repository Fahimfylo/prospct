# Elasticsearch Data Mapping Guide for PROSPCT Filters

## Overview
This guide maps each frontend filter option to the corresponding Elasticsearch database schema fields, providing the exact query structure for perfect filtering.

---

## Filter-to-Schema Mapping Table

| # | Filter Name | optionType | Schema Field(s) | Data Type | Query Type |
|---|-------------|------------|-----------------|-----------|------------|
| 1 | Country | `countries` | `person_location_country` | string | `term` / `terms` |
| 2 | City | `city` | `person_location_city` | string | `term` / `terms` |
| 3 | ZIP / Postal Code | `zip` | `person_location_postal_code` | string | `term` / `terms` |
| 4 | Job Title | `jobTitle` | `person_title`, `person_title_normalized`, `primary_title_normalized_for_faceting` | string | `match` / `multi_match` |
| 5 | List | `list` | `contact_label_ids`, `label_ids` | array[string] | `terms` |
| 6 | Industry | `industry` | `organization_industries` | array[string] | `terms` |
| 7 | Seniority | `seniority` | `person_seniority` | string | `term` / `terms` |
| 8 | Name | `personName` | `person_name`, `person_name_unanalyzed_downcase`, `person_first_name_unanalyzed`, `person_last_name_unanalyzed` | string | `multi_match` |
| 9 | Employees | `employeeRange` | `organization_num_current_employees` | integer | `range` |
| 10 | Annual Revenue | `revenueRange` | `organization_revenue_in_thousands_int` | integer | `range` |
| 11 | Email Status | `emailStatus` | `person_email_status_cd` | string | `term` / `terms` |
| 12 | Email Type | `emailType` | `person_email` (domain extraction) | string | `wildcard` / `prefix` |
| 13 | Founded Year | `foundedYear` | `organization_founded_year` | integer | `range` |
| 14 | Company Name | `organizationName` | `organization_name`, `sanitized_organization_name_unanalyzed` | string | `multi_match` |

---

## Detailed Filter Implementation

### 1. Country Filter
**Schema Field:** `person_location_country`

**Value Mapping:**
- Frontend values from `countryList` (e.g., "United States", "India", "United Kingdom")
- Direct match to schema values

**Elasticsearch Query:**
```json
{
  "term": {
    "person_location_country": "United States"
  }
}
```

**Multiple Selections:**
```json
{
  "terms": {
    "person_location_country": ["United States", "Canada", "United Kingdom"]
  }
}
```

**Note:** Ensure exact case-sensitive match or use `keyword` analyzer.

---

### 2. City Filter
**Schema Field:** `person_location_city`

**Value Mapping:**
- Dynamically fetched from DB
- Direct string match

**Elasticsearch Query:**
```json
{
  "term": {
    "person_location_city": "New York"
  }
}
```

**Aggregation for Dynamic Options:**
```json
{
  "aggs": {
    "cities": {
      "terms": {
        "field": "person_location_city",
        "size": 100
      }
    }
  }
}
```

---

### 3. ZIP / Postal Code Filter
**Schema Field:** `person_location_postal_code`

**Elasticsearch Query:**
```json
{
  "term": {
    "person_location_postal_code": "10001"
  }
}
```

---

### 4. Job Title Filter
**Schema Fields:** 
- `person_title` (analyzed)
- `person_title_normalized` (normalized)
- `primary_title_normalized_for_faceting` (for faceting)

**Value Mapping:**
- Frontend values from `jobTitle` array (e.g., "Software Engineer", "Product Manager")
- Use normalized field for exact matching

**Elasticsearch Query:**
```json
{
  "multi_match": {
    "query": "Software Engineer",
    "fields": [
      "person_title_normalized^2",
      "primary_title_normalized_for_faceting^3",
      "person_title"
    ],
    "type": "best_fields"
  }
}
```

**Exact Match (when optionType matches exactly):**
```json
{
  "term": {
    "primary_title_normalized_for_faceting": "software engineer"
  }
}
```

**Note:** Normalize frontend values to lowercase for matching with normalized fields.

---

### 5. List Filter
**Schema Fields:** 
- `contact_label_ids` (array of strings)
- `label_ids` (array of strings)

**Value Mapping:**
- Lists contain label IDs (UUIDs)
- Use `terms` query for array matching

**Elasticsearch Query:**
```json
{
  "terms": {
    "contact_label_ids": ["label-id-1", "label-id-2"]
  }
}
```

**OR Logic (match any label):**
```json
{
  "bool": {
    "should": [
      { "terms": { "contact_label_ids": ["label-1", "label-2"] } },
      { "terms": { "label_ids": ["label-1", "label-2"] } }
    ]
  }
}
```

---

### 6. Industry Filter
**Schema Field:** `organization_industries`

**Value Mapping:**
- Frontend values from `industryList` (e.g., "Computer Software", "Healthcare")
- Schema field is an **array** of strings
- Direct match to industry names

**Elasticsearch Query:**
```json
{
  "terms": {
    "organization_industries": ["Computer Software", "Information Technology & Services"]
  }
}
```

**Aggregation for Industry Facets:**
```json
{
  "aggs": {
    "industries": {
      "terms": {
        "field": "organization_industries",
        "size": 200
      }
    }
  }
}
```

---

### 7. Seniority Filter
**Schema Field:** `person_seniority`

**Value Mapping:**
| Frontend Value | Schema Value |
|----------------|--------------|
| "Owner" | "Owner" |
| "Partner" | "Partner" |
| "Chief Officer" | "C-Suite" or "Chief" |
| "VP" | "VP" |
| "Director" | "Director" |
| "Senior" | "Senior" |
| "Manager" | "Manager" |
| "Intern" | "Intern" |
| "Unpaid" | "Unpaid" |

**Elasticsearch Query:**
```json
{
  "terms": {
    "person_seniority": ["Director", "VP", "Senior"]
  }
}
```

**Note:** Verify exact schema values match frontend list. May need normalization.

---

### 8. Name Filter
**Schema Fields:**
- `person_name` (full name)
- `person_name_unanalyzed_downcase` (lowercase)
- `person_first_name_unanalyzed`
- `person_last_name_unanalyzed`

**Elasticsearch Query:**
```json
{
  "multi_match": {
    "query": "John Doe",
    "fields": [
      "person_name^3",
      "person_name_unanalyzed_downcase^2",
      "person_first_name_unanalyzed",
      "person_last_name_unanalyzed"
    ],
    "type": "best_fields"
  }
}
```

**Partial Match / Autocomplete:**
```json
{
  "multi_match": {
    "query": "John",
    "fields": [
      "person_name*",
      "person_first_name_unanalyzed*"
    ],
    "type": "bool_prefix"
  }
}
```

---

### 9. Employees Filter
**Schema Field:** `organization_num_current_employees`

**Value Mapping:**
| Frontend Value | Min | Max |
|----------------|-----|-----|
| "1 - 10" | 1 | 10 |
| "11 - 20" | 11 | 20 |
| "21 - 50" | 21 | 50 |
| "51 - 100" | 51 | 100 |
| "101 - 200" | 101 | 200 |
| "201 - 500" | 201 | 500 |
| "501 - 1000" | 501 | 1000 |
| "1001 - 2000" | 1001 | 2000 |
| "2001 - 5000" | 2001 | 5000 |
| "5001 - 10000" | 5001 | 10000 |
| "10001 and more" | 10001 | null |

**Elasticsearch Query:**
```json
{
  "range": {
    "organization_num_current_employees": {
      "gte": 51,
      "lte": 100
    }
  }
}
```

**For "10001 and more":**
```json
{
  "range": {
    "organization_num_current_employees": {
      "gte": 10001
    }
  }
}
```

---

### 10. Annual Revenue Filter
**Schema Field:** `organization_revenue_in_thousands_int`

**⚠️ Important:** Schema stores revenue in **thousands** (integer)

**Value Mapping:**
| Frontend Value | Min ($K) | Max ($K) |
|----------------|----------|----------|
| "0M - 0.1M" | 0 | 100 |
| "0.1M - 0.5M" | 100 | 500 |
| "0.5M - 1M" | 500 | 1000 |
| "1M - 5M" | 1000 | 5000 |
| "5M - 10M" | 5000 | 10000 |
| "10M - 25M" | 10000 | 25000 |
| "25M - 50M" | 25000 | 50000 |
| "50M - 100M" | 50000 | 100000 |
| "100M - 500M" | 100000 | 500000 |
| "500M - 1B" | 500000 | 1000000 |
| "1B - 5B" | 1000000 | 5000000 |
| "5B - 10B" | 5000000 | 10000000 |
| "10B and more" | 10000000 | null |

**Elasticsearch Query:**
```json
{
  "range": {
    "organization_revenue_in_thousands_int": {
      "gte": 5000,
      "lte": 10000
    }
  }
}
```

---

### 11. Email Status Filter
**Schema Field:** `person_email_status_cd`

**Value Mapping:**
| Frontend Value | Schema Value |
|----------------|--------------|
| "Verified" | "verified" |
| "Unavailable" | "unavailable" |
| "Extrapolated" | "extrapolated" |

**Elasticsearch Query:**
```json
{
  "terms": {
    "person_email_status_cd": ["verified", "unavailable"]
  }
}
```

**Note:** Verify exact case format in your data. May need lowercase normalization.

---

### 12. Email Type Filter
**Schema Field:** `person_email`

**Value Mapping:**
| Frontend Value | Query Pattern |
|----------------|---------------|
| "@gmail.com" | `* @gmail.com` |
| "@yahoo.com" | `* @yahoo.com` |
| "@outlook.com" | `* @outlook.com` |

**Elasticsearch Query:**
```json
{
  "wildcard": {
    "person_email": {
      "value": "*@gmail.com"
    }
  }
}
```

**Alternative - Using `regexp`:**
```json
{
  "regexp": {
    "person_email": ".*@gmail\\.com$"
  }
}
```

**Multiple Email Types:**
```json
{
  "bool": {
    "should": [
      { "wildcard": { "person_email": "*@gmail.com" } },
      { "wildcard": { "person_email": "*@yahoo.com" } }
    ]
  }
}
```

---

### 13. Founded Year Filter
**Schema Field:** `organization_founded_year`

**Elasticsearch Query:**
```json
{
  "range": {
    "organization_founded_year": {
      "gte": 2010,
      "lte": 2020
    }
  }
}
```

**Exact Year:**
```json
{
  "term": {
    "organization_founded_year": 2015
  }
}
```

**Note:** Schema allows `null` values. Use `exists` query to filter out nulls:
```json
{
  "exists": {
    "field": "organization_founded_year"
  }
}
```

---

### 14. Company Name Filter
**Schema Fields:**
- `organization_name`
- `sanitized_organization_name_unanalyzed`

**Elasticsearch Query:**
```json
{
  "multi_match": {
    "query": "ABC Company",
    "fields": [
      "sanitized_organization_name_unanalyzed^3",
      "organization_name^2"
    ],
    "type": "best_fields"
  }
}
```

**Partial Match / Autocomplete:**
```json
{
  "match_phrase_prefix": {
    "organization_name": "ABC"
  }
}
```

---

## Combined Query Example

Here's how to combine multiple filters in a single Elasticsearch query:

```json
{
  "query": {
    "bool": {
      "must": [
        {
          "term": {
            "person_location_country": "United States"
          }
        },
        {
          "terms": {
            "person_seniority": ["Director", "VP", "Manager"]
          }
        },
        {
          "range": {
            "organization_num_current_employees": {
              "gte": 51,
              "lte": 200
            }
          }
        },
        {
          "terms": {
            "organization_industries": ["Computer Software", "IT Services"]
          }
        }
      ],
      "must_not": [],
      "filter": [
        {
          "range": {
            "organization_revenue_in_thousands_int": {
              "gte": 5000,
              "lte": 50000
            }
          }
        }
      ],
      "should": [
        {
          "multi_match": {
            "query": "Software Engineer",
            "fields": ["person_title_normalized", "primary_title_normalized_for_faceting"]
          }
        }
      ],
      "minimum_should_match": 1
    }
  },
  "size": 50,
  "from": 0,
  "aggs": {
    "countries": {
      "terms": { "field": "person_location_country", "size": 100 }
    },
    "industries": {
      "terms": { "field": "organization_industries", "size": 200 }
    },
    "seniority": {
      "terms": { "field": "person_seniority", "size": 20 }
    }
  }
}
```

---

## Query Builder Function (JavaScript)

```javascript
function buildElasticQuery(filters) {
  const boolQuery = {
    bool: {
      must: [],
      filter: []
    }
  };

  // Country
  if (filters.countries?.length) {
    boolQuery.bool.must.push({
      terms: { person_location_country: filters.countries }
    });
  }

  // City
  if (filters.city?.length) {
    boolQuery.bool.must.push({
      terms: { person_location_city: filters.city }
    });
  }

  // ZIP
  if (filters.zip?.length) {
    boolQuery.bool.must.push({
      terms: { person_location_postal_code: filters.zip }
    });
  }

  // Job Title
  if (filters.jobTitle?.length) {
    boolQuery.bool.must.push({
      multi_match: {
        query: filters.jobTitle.join(' '),
        fields: [
          'person_title_normalized^2',
          'primary_title_normalized_for_faceting^3',
          'person_title'
        ]
      }
    });
  }

  // Industry
  if (filters.industry?.length) {
    boolQuery.bool.must.push({
      terms: { organization_industries: filters.industry }
    });
  }

  // Seniority
  if (filters.seniority?.length) {
    boolQuery.bool.must.push({
      terms: { person_seniority: filters.seniority }
    });
  }

  // Name
  if (filters.personName) {
    boolQuery.bool.must.push({
      multi_match: {
        query: filters.personName,
        fields: [
          'person_name^3',
          'person_name_unanalyzed_downcase^2',
          'person_first_name_unanalyzed',
          'person_last_name_unanalyzed'
        ]
      }
    });
  }

  // Employee Range
  if (filters.employeeRange?.length) {
    const range = parseRange(filters.employeeRange[0]);
    boolQuery.bool.filter.push({
      range: {
        organization_num_current_employees: {
          gte: range.min,
          lte: range.max
        }
      }
    });
  }

  // Revenue Range
  if (filters.revenueRange?.length) {
    const range = parseRevenueRange(filters.revenueRange[0]);
    boolQuery.bool.filter.push({
      range: {
        organization_revenue_in_thousands_int: {
          gte: range.min,
          lte: range.max
        }
      }
    });
  }

  // Email Status
  if (filters.emailStatus?.length) {
    boolQuery.bool.must.push({
      terms: { 
        person_email_status_cd: filters.emailStatus.map(s => s.toLowerCase()) 
      }
    });
  }

  // Email Type
  if (filters.emailType?.length) {
    boolQuery.bool.must.push({
      bool: {
        should: filters.emailType.map(type => ({
          wildcard: { person_email: `*${type}` }
        }))
      }
    });
  }

  // Founded Year
  if (filters.foundedYear) {
    boolQuery.bool.filter.push({
      range: {
        organization_founded_year: {
          gte: filters.foundedYear.min,
          lte: filters.foundedYear.max
        }
      }
    });
  }

  // Company Name
  if (filters.organizationName) {
    boolQuery.bool.must.push({
      multi_match: {
        query: filters.organizationName,
        fields: [
          'sanitized_organization_name_unanalyzed^3',
          'organization_name^2'
        ]
      }
    });
  }

  // List/Labels
  if (filters.list?.length) {
    boolQuery.bool.must.push({
      terms: { contact_label_ids: filters.list }
    });
  }

  return {
    query: boolQuery,
    size: filters.pageSize || 50,
    from: filters.from || 0
  };
}

// Helper: Parse employee range string
function parseRange(rangeStr) {
  if (rangeStr.includes('and more')) {
    return { min: parseInt(rangeStr), max: null };
  }
  const [min, max] = rangeStr.split('-').map(s => parseInt(s.trim()));
  return { min, max };
}

// Helper: Parse revenue range string
function parseRevenueRange(rangeStr) {
  const rangeMap = {
    '0M - 0.1M': { min: 0, max: 100 },
    '0.1M - 0.5M': { min: 100, max: 500 },
    '0.5M - 1M': { min: 500, max: 1000 },
    '1M - 5M': { min: 1000, max: 5000 },
    '5M - 10M': { min: 5000, max: 10000 },
    '10M - 25M': { min: 10000, max: 25000 },
    '25M - 50M': { min: 25000, max: 50000 },
    '50M - 100M': { min: 50000, max: 100000 },
    '100M - 500M': { min: 100000, max: 500000 },
    '500M - 1B': { min: 500000, max: 1000000 },
    '1B - 5B': { min: 1000000, max: 5000000 },
    '5B - 10B': { min: 5000000, max: 10000000 },
    '10B and more': { min: 10000000, max: null }
  };
  return rangeMap[rangeStr];
}
```

---

## Elasticsearch Index Mapping (Recommended)

```json
{
  "mappings": {
    "properties": {
      "person_location_country": {
        "type": "keyword"
      },
      "person_location_city": {
        "type": "keyword"
      },
      "person_location_postal_code": {
        "type": "keyword"
      },
      "person_title": {
        "type": "text",
        "analyzer": "standard",
        "fields": {
          "keyword": {
            "type": "keyword"
          }
        }
      },
      "person_title_normalized": {
        "type": "keyword"
      },
      "primary_title_normalized_for_faceting": {
        "type": "keyword"
      },
      "contact_label_ids": {
        "type": "keyword"
      },
      "label_ids": {
        "type": "keyword"
      },
      "organization_industries": {
        "type": "keyword"
      },
      "person_seniority": {
        "type": "keyword"
      },
      "person_name": {
        "type": "text",
        "analyzer": "standard"
      },
      "person_name_unanalyzed_downcase": {
        "type": "keyword"
      },
      "person_first_name_unanalyzed": {
        "type": "keyword"
      },
      "person_last_name_unanalyzed": {
        "type": "keyword"
      },
      "organization_num_current_employees": {
        "type": "integer"
      },
      "organization_revenue_in_thousands_int": {
        "type": "integer"
      },
      "person_email_status_cd": {
        "type": "keyword"
      },
      "person_email": {
        "type": "keyword"
      },
      "organization_founded_year": {
        "type": "integer"
      },
      "organization_name": {
        "type": "text",
        "analyzer": "standard"
      },
      "sanitized_organization_name_unanalyzed": {
        "type": "keyword"
      }
    }
  }
}
```

---

## Additional Schema Fields for Enhanced Filtering

These fields from your schema can add powerful filters:

| Field | Type | Use Case |
|-------|------|----------|
| `contact_email_bounced` | boolean | Email bounced filter |
| `contact_email_open` | boolean | Email opened filter |
| `contact_email_clicked` | boolean | Email clicked filter |
| `contact_email_replied` | boolean | Replied filter |
| `contact_email_sent` | boolean | Email sent filter |
| `contact_engagement_score` | integer | Engagement scoring |
| `person_functions` | array[string] | Job function filter |
| `job_functions` | object | Detailed function breakdown |
| `organization_domain` | string | Company domain filter |
| `organization_website_url` | string | Website filter |
| `person_linkedin_url` | string | LinkedIn presence |
| `contact_phone_numbers` | array[object] | Phone availability |
| `person_seniority` | string | Seniority levels |
| `organization_total_funding_long` | integer | Total funding filter |
| `organization_latest_funding_stage_cd` | integer | Funding stage |
| `contact_source` | string | Lead source |
| `contact_stage_id` | string | Contact stage |
| `organization_hq_location_country` | string | HQ country |
| `organization_hq_location_city` | string | HQ city |

---

## Best Practices

1. **Use `keyword` type** for exact matches (countries, industries, seniority)
2. **Use `text` + `multi_match`** for fuzzy searches (names, company names, job titles)
3. **Use `range`** for numeric fields (employees, revenue, founded year)
4. **Use `terms`** for multi-select filters
5. **Use aggregations** to dynamically populate filter options
6. **Store frontend values in lowercase** and normalize before querying
7. **Use `bool.filter`** for caching-eligible queries (better performance)
8. **Handle null values** with `exists` query when needed

---

## Performance Tips

- Use `filter` context instead of `must` when scoring isn't needed (enables caching)
- Limit aggregation sizes to reasonable numbers
- Use `size` and `from` for pagination
- Consider using `search_after` for deep pagination
- Pre-compute common aggregations if possible

---
