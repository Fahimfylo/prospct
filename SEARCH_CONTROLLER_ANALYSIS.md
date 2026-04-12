# Search Controller Analysis & ElasticSearch Mapping Integration

## Overview
Your `searchController.js` already uses Elasticsearch effectively, but there are **critical mapping mismatches** and **optimization opportunities** when compared to the perfect mapping guide.

---

## 🔍 Current Implementation Analysis

### ✅ What's Working Well

1. **Elasticsearch Integration**: Already using ES as primary search engine
2. **Redis Caching**: Cache layer with proper cache key generation
3. **Hybrid Approach**: ES for search + MongoDB for full profiles
4. **Pagination**: Proper `from/size` pagination
5. **View Types**: Supports `total`, `saved`, `new` views
6. **Field Config Pattern**: Dynamic field configuration system

### ⚠️ Critical Issues Found

---

## 1. **Field Mapping Mismatches**

### Issue 1.1: Incorrect Schema Field Names
**Current Code (Lines 76-106):**
```javascript
const fieldConfig = {
  countries: { type: "keyword", transform: toProperCase },
  emailStatus: { type: "keyword", transform: toProperCase },
  seniority: { type: "keyword", transform: toLower },
  industry: { type: "keyword", transform: toLower },
  // ...
};
```

**Problem:**
- ❌ `countries` → ES uses `person_location_country` (not `countries`)
- ❌ `emailStatus` → ES uses `person_email_status_cd` (not `emailStatus`)
- ❌ `seniority` → ES uses `person_seniority` (not `seniority`)
- ❌ `industry` → ES uses `organization_industries` (not `industry`)

**Impact:** Query is searching non-existent fields, causing **silent failures or empty results**.

---

### Issue 1.2: Keyword Suffix Anti-Pattern
**Current Code (Line 117):**
```javascript
filter.push({ terms: { [`${key}.keyword`]: processed } });
```

**Problem:**
- If field is already `keyword` type in ES mapping, `.keyword` suffix is redundant
- If field is `text`, using `.keyword` prevents full-text search
- Schema shows fields like `person_location_country` should be `keyword` directly

**Fix:** Map to actual ES field names, don't rely on `.keyword` dynamic suffix.

---

### Issue 1.3: Industry Transform Lowercase
**Current Code (Line 79):**
```javascript
industry: { type: "keyword", transform: toLower },
```

**Problem:**
- `industryList` in `data.js` has proper case: "Computer Software", "Healthcare"
- Schema field `organization_industries` stores proper case
- Lowercase transform causes **mismatch**

**Fix:** Remove lowercase transform or use exact match.

---

### Issue 1.4: Job Title Match Phrase
**Current Code (Lines 80-81):**
```javascript
jobTitle: { type: "match_phrase", arrayMode: "should" },
```

**Problem:**
- Uses `jobTitle` as field name, but schema has:
  - `person_title`
  - `person_title_normalized`
  - `primary_title_normalized_for_faceting`
- `match_phrase` is too strict for job title matching
- Should use `multi_match` with boosts

**Fix:** Use the mapping guide's `multi_match` approach with normalized fields.

---

## 2. **Range Query Issues**

### Issue 2.1: Revenue Range Field Name
**Current Code (Lines 84-88):**
```javascript
revenueRange: {
  type: "range",
  esField: "revenueThousands",
  divider: 1000,
},
```

**Problem:**
- ❌ `revenueThousands` is not a schema field
- ✅ Correct field: `organization_revenue_in_thousands_int`
- Divider logic is correct (frontend shows millions, schema stores thousands)

**Fix:**
```javascript
revenueRange: {
  type: "range",
  esField: "organization_revenue_in_thousands_int",
  divider: 1000,
},
```

---

### Issue 2.2: Employee Range Divider
**Current Code (Lines 89-93):**
```javascript
employeeRange: {
  type: "range",
  esField: "organization_num_current_employees",
  divider: 1,
},
```

**Status:** ✅ Correct field name and divider

**But:** Range parsing logic (Lines 147-190) is overly complex. Frontend sends exact strings like `"51 - 100"`, which need proper parsing.

---

## 3. **Missing Filter Mappings**

### Not Mapped But in Frontend:

| Frontend Filter | Current Mapping | Schema Field |
|-----------------|-----------------|--------------|
| `list` (labels) | ❌ Missing | `contact_label_ids`, `label_ids` |
| `city` | ⚠️ Wrong field | `person_location_city` |
| `zip` | ⚠️ Wrong field | `person_location_postal_code` |
| `organizationName` | ⚠️ Wrong field | `organization_name` |
| `personName` | ⚠️ Wrong field | `person_name` |
| `foundedYear` | ❌ Missing | `organization_founded_year` |
| `emailType` | ❌ Missing | `person_email` (wildcard) |

---

## 4. **Transform Function Issues**

### Issue 4.1: Country Name Capitalization
**Current Code (Line 71-72):**
```javascript
const toProperCase = (v) =>
  String(v).replace(/\b\w/g, (c) => c.toUpperCase());
```

**Problem:**
- Converts "united states" → "United States" ✅
- But `countryList` in `data.js` already has proper case
- May double-capitalize if user input is already correct

**Status:** Acceptable, but verify against actual ES data format.

---

### Issue 4.2: Email Status Case
**Current Code (Line 76):**
```javascript
emailStatus: { type: "keyword", transform: toProperCase },
```

**Problem:**
- Transforms "verified" → "Verified"
- Schema field `person_email_status_cd` may store lowercase
- Need to verify actual ES data format

**Fix:** Check your ES index mapping. If lowercase:
```javascript
emailStatus: { type: "keyword", transform: toLower },
```

---

## 5. **Query Structure Issues**

### Issue 5.1: Must vs Filter Context
**Current Code (Lines 210-214):**
```javascript
const baseEsQuery = {
  bool: {
    must: must.length > 0 ? must : [{ match_all: {} }],
    filter,
  },
};
```

**Problem:**
- `match_phrase` and `match_phrase_prefix` go into `must` (affects scoring)
- For filters, scoring is unnecessary → should use `filter` context for caching
- All filters should ideally be in `filter` for performance

**Optimization:** Move all exact-match filters to `filter` context.

---

### Issue 5.2: Match All Fallback
**Current Code:**
```javascript
must: must.length > 0 ? must : [{ match_all: {} }],
```

**Problem:**
- When no `must` clauses, uses `match_all`
- But `filter` array may still have clauses
- Redundant: `bool: { filter: [...] }` works without `match_all`

**Fix:**
```javascript
must: must.length > 0 ? must : undefined,
```

---

## 6. **Performance Issues**

### Issue 6.1: Wildcard Queries on Every Field
**Current Code (Lines 193-210):**
```javascript
case "wildcard": {
  const wildcardQueries = validValues.flatMap((v) => {
    const queryValue = `*${v}*`;
    return [
      { wildcard: { [`${key}.keyword`]: { value: queryValue, case_insensitive: true } } },
      { wildcard: { [key]: { value: queryValue, case_insensitive: true } } },
    ];
  });
```

**Problem:**
- Leading wildcard `*value*` prevents index optimization
- Creates 2 queries per value (keyword + text)
- Very expensive on large indices

**Optimization:**
- Use `match` or `term` for exact fields
- Reserve wildcards only for search fields (email, LinkedIn)

---

### Issue 6.2: Multiple Saved Count Queries
**Current Code (Lines 318-332):**
```javascript
if (viewType === "total") {
  if (savedContactIds.length > 0) {
    const savedCountResult = await esClient.count({ ... });
    savedCount = savedCountResult.count;
  }
}
```

**Problem:**
- Executes **separate ES query** just for counting saved items
- Can be done with aggregations in main query

**Optimization:** Use ES aggregations to get counts in single query.

---

## 🔧 Recommended Fixes

### Fix 1: Correct Field Mapping Configuration

**Replace lines 76-106 with:**

```javascript
const fieldConfig = {
  // Location filters
  countries: { 
    type: "terms", 
    esField: "person_location_country",
    transform: toProperCase 
  },
  city: { 
    type: "terms", 
    esField: "person_location_city" 
  },
  zip: { 
    type: "terms", 
    esField: "person_location_postal_code" 
  },
  
  // Person filters
  personName: { 
    type: "multi_match",
    fields: [
      "person_name^3",
      "person_name_unanalyzed_downcase^2",
      "person_first_name_unanalyzed",
      "person_last_name_unanalyzed"
    ]
  },
  seniority: { 
    type: "terms", 
    esField: "person_seniority"
  },
  jobTitle: { 
    type: "multi_match",
    fields: [
      "primary_title_normalized_for_faceting^3",
      "person_title_normalized^2",
      "person_title"
    ]
  },
  
  // Organization filters
  organizationName: { 
    type: "multi_match",
    fields: [
      "sanitized_organization_name_unanalyzed^3",
      "organization_name^2"
    ]
  },
  industry: { 
    type: "terms", 
    esField: "organization_industries"
    // Remove toLower transform - use exact case
  },
  
  // Range filters
  employeeRange: {
    type: "range",
    esField: "organization_num_current_employees",
    divider: 1,
  },
  revenueRange: {
    type: "range",
    esField: "organization_revenue_in_thousands_int",
    divider: 1000, // Convert frontend millions to schema thousands
  },
  foundedYear: {
    type: "range",
    esField: "organization_founded_year",
  },
  
  // Email filters
  emailStatus: { 
    type: "terms", 
    esField: "person_email_status_cd",
    transform: toLower // Verify actual case in your data
  },
  emailType: {
    type: "wildcard",
    esField: "person_email",
  },
  
  // List/Labels
  list: {
    type: "terms",
    esField: "contact_label_ids",
  },
  
  // Enrich-specific (wildcard is OK here)
  personEmail: { 
    type: "wildcard", 
    esField: "person_email" 
  },
  personLinkedinUrl: { 
    type: "wildcard", 
    esField: "person_linkedin_url" 
  },
  organizationLinkedinUrl: { 
    type: "wildcard", 
    esField: "organization_linkedin_url" 
  },
};
```

---

### Fix 2: Updated Query Builder Switch Statement

**Replace lines 109-213 with:**

```javascript
Object.entries(filters).forEach(([key, values]) => {
  const config = fieldConfig[key];
  if (!config || !values) return;

  const validValues = (Array.isArray(values) ? values : [values]).filter(
    (v) => v !== undefined && v !== null && String(v).trim() !== "",
  );
  if (validValues.length === 0) return;

  const esField = config.esField || key;

  switch (config.type) {
    case "terms": {
      const processed = config.transform
        ? validValues.map(config.transform)
        : validValues;
      filter.push({ terms: { [esField]: processed } });
      break;
    }
    
    case "multi_match": {
      must.push({
        multi_match: {
          query: validValues.join(" "),
          fields: config.fields,
          type: "best_fields",
        },
      });
      break;
    }
    
    case "range": {
      const divider = config.divider || 1;
      const rangeQueries = validValues
        .map((range) => {
          if (typeof range === "object") {
            const rParams = {};
            if (range.gte != null) rParams.gte = Number(range.gte) / divider;
            if (range.lte != null) rParams.lte = Number(range.lte) / divider;
            if (range.gt != null) rParams.gt = Number(range.gt) / divider;
            if (range.lt != null) rParams.lt = Number(range.lt) / divider;
            return Object.keys(rParams).length > 0 
              ? { range: { [esField]: rParams } } 
              : null;
          } else {
            const cleanStr = String(range)
              .replace(/[\$,€£\s]/g, "")
              .trim();

            if (cleanStr.toUpperCase() === "UNKNOWN") {
              return { term: { [esField]: "Unknown" } };
            }

            const rParams = {};

            // Handle "X and more" format
            if (cleanStr.includes("andmore")) {
              const numStr = cleanStr.replace("andmore", "");
              const num = parseNumber(numStr);
              if (!Number.isNaN(num)) rParams.gte = num / divider;
            }
            // Handle "X - Y" format (with spaces)
            else if (cleanStr.includes("-")) {
              const parts = cleanStr.split("-").map(p => p.trim()).filter(Boolean);
              if (parts.length === 2) {
                const minVal = parseNumber(parts[0]);
                const maxVal = parseNumber(parts[1]);
                if (!Number.isNaN(minVal)) rParams.gte = minVal / divider;
                if (!Number.isNaN(maxVal)) rParams.lte = maxVal / divider;
              }
            } 
            // Handle comparison operators
            else if (cleanStr.startsWith(">=")) {
              const num = parseNumber(cleanStr.slice(2));
              if (!Number.isNaN(num)) rParams.gte = num / divider;
            } else if (cleanStr.startsWith("<=")) {
              const num = parseNumber(cleanStr.slice(2));
              if (!Number.isNaN(num)) rParams.lte = num / divider;
            } else if (cleanStr.startsWith(">")) {
              const num = parseNumber(cleanStr.slice(1));
              if (!Number.isNaN(num)) rParams.gt = num / divider;
            } else if (cleanStr.startsWith("<")) {
              const num = parseNumber(cleanStr.slice(1));
              if (!Number.isNaN(num)) rParams.lt = num / divider;
            }

            Object.keys(rParams).forEach((k) => {
              if (Number.isNaN(rParams[k])) delete rParams[k];
            });

            return Object.keys(rParams).length > 0
              ? { range: { [esField]: rParams } }
              : null;
          }
        })
        .filter(Boolean);

      if (rangeQueries.length > 0) {
        filter.push({
          bool: { should: rangeQueries, minimum_should_match: 1 },
        });
      }
      break;
    }
    
    case "wildcard": {
      // Only use wildcard for email/LinkedIn, not for exact-match fields
      const wildcardQueries = validValues.map((v) => ({
        wildcard: {
          [esField]: {
            value: v.includes("@") ? `*${v}` : `*${v}*`,
            case_insensitive: true,
          },
        },
      }));
      
      filter.push({
        bool: { should: wildcardQueries, minimum_should_match: 1 },
      });
      break;
    }
  }
});
```

---

### Fix 3: Add Missing Filters to fieldConfig

```javascript
// Add these to fieldConfig:

foundedYear: {
  type: "range",
  esField: "organization_founded_year",
},

emailType: {
  type: "wildcard",
  esField: "person_email",
  prefixMatch: true, // For email domains like @gmail.com
},

list: {
  type: "terms",
  esField: "contact_label_ids",
},
```

**And handle `emailType` specially:**

```javascript
// Add in switch statement:
case "wildcard": {
  const wildcardQueries = config.prefixMatch
    ? validValues.map((v) => ({
        wildcard: {
          [esField]: {
            value: v.startsWith("@") ? `*${v}` : v,
            case_insensitive: true,
          },
        },
      }))
    : validValues.flatMap((v) => ({
        wildcard: {
          [esField]: {
            value: `*${v}*`,
            case_insensitive: true,
          },
        },
      }));
  
  filter.push({
    bool: { should: wildcardQueries, minimum_should_match: 1 },
  });
  break;
}
```

---

## 📊 Query Performance Comparison

| Aspect | Current | Optimized |
|--------|---------|-----------|
| Field Lookups | ❌ Wrong field names | ✅ Correct schema fields |
| Filter Context | ⚠️ Mixed must/filter | ✅ All filters in `filter` |
| Wildcard Queries | ❌ Double queries | ✅ Single, targeted |
| Job Title Search | ⚠️ match_phrase | ✅ multi_match with boosts |
| Industry Match | ❌ Lowercase mismatch | ✅ Exact case match |
| Revenue Range | ❌ Wrong field | ✅ Correct field + divider |
| Email Type | ❌ Not implemented | ✅ Wildcard domain match |
| Founded Year | ❌ Not implemented | ✅ Range query |
| Labels/Lists | ❌ Not implemented | ✅ Terms query |

---

## 🚀 Priority Fix List

### 🔴 Critical (Breaks Functionality)
1. **Fix field name mappings** → `countries` → `person_location_country`, etc.
2. **Fix revenue range field** → `revenueThousands` → `organization_revenue_in_thousands_int`
3. **Remove industry lowercase transform** → Use exact case match
4. **Add missing filters** → `list`, `foundedYear`, `emailType`

### 🟡 High Priority (Performance)
5. **Move all filters to `filter` context** → Enable ES query cache
6. **Optimize wildcard queries** → Single query, not double
7. **Use proper multi_match for name/company** → Better relevance

### 🟢 Nice to Have (Code Quality)
8. **Add field validation** → Log unknown filter keys
9. **Extract query builder** → Separate function for testability
10. **Add aggregation counts** → Single query instead of multiple count calls

---

## 🧪 Testing Checklist

After applying fixes, verify:

- [ ] Country filter returns results (test: "United States")
- [ ] Industry filter works with proper case (test: "Computer Software")
- [ ] Employee range filters correctly (test: "51 - 100")
- [ ] Revenue range converts millions→thousands (test: "5M - 10M" → 5000-10000)
- [ ] Email status filters by lowercase (test: "verified")
- [ ] Email type matches domains (test: "@gmail.com")
- [ ] Founded year range works (test: 2010-2020)
- [ ] Job title fuzzy matches (test: "Software Engineer")
- [ ] Company name partial matches (test: "ABC")
- [ ] Label/list filters work (test: saved label IDs)
- [ ] Combined filters work (test: Country + Industry + Seniority)
- [ ] Pagination works with filters
- [ ] Saved/New/Total views all work

---

## 📝 Next Steps

1. **Audit your ES index mapping** → Run `GET contacts_search/_mapping` to verify actual field types
2. **Check data format** → Sample a few documents to see actual case format (lowercase vs proper case)
3. **Apply fieldConfig fixes** → Replace with corrected mapping
4. **Test each filter individually** → Verify one at a time
5. **Monitor ES query logs** → Watch for `field_not_found` errors
6. **Add request logging** → Log actual ES queries being sent

---

## 🔧 Quick Debug Script

Add this temporarily to see what ES is actually receiving:

```javascript
// Add before esClient.search() call
console.log("🔍 ES Query Being Sent:", JSON.stringify({
  index: "contacts_search",
  query: effectiveQuery
}, null, 2));
```

Then test with a single filter and verify the field names match your ES schema.
