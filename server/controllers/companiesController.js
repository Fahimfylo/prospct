const companyDeduplicationService = require("../services/companyDeduplicationService");

const companiesController = {
  getCompanies: async (req, res) => {
    try {
      const {
        currentPage = 1,
        limit = 25,
        hasCompany = true,
        // Extract filter parameters
        organizationName,
        location,
        industry,
        employeeRange,
        keywords,
        organization_domain,
        ...otherFilters
      } = req.query;

      // Build filters object - filters are applied cumulatively (AND logic)
      const filters = {
        ...otherFilters
      };

      // Only add filters if they have values (removes empty/undefined filters)
      if (organizationName) filters.organizationName = organizationName;
      if (location) filters.location = location;
      if (industry) filters.industry = industry;
      if (employeeRange) filters.employeeRange = employeeRange;
      if (keywords) filters.keywords = keywords;
      if (organization_domain) filters.organization_domain = organization_domain;

      // Always include hasCompany filter for default state (shows all companies)
      // When other filters are applied, they combine with this (AND logic)
      filters.hasCompany = hasCompany;

      console.log("[Companies] Request params:", { currentPage, limit, filters });

      // Get filtered companies using the deduplication service
      const result = await companyDeduplicationService.getFilteredCompanies({
        filters,
        page: parseInt(currentPage, 10),
        limit: parseInt(limit, 10)
      });

      res.status(200).json({
        results: result.companies,
        totalHits: result.total,
        page: result.page,
        totalPages: result.totalPages
      });

    } catch (error) {
      console.error("Error fetching companies:", error);
      res.status(500).json({ error: "Failed to fetch companies" });
    }
  },

  getCompanyCounts: async (req, res) => {
    try {
      const {
        hasCompany = true,
        // Extract filter parameters
        organizationName,
        location,
        industry,
        employeeRange,
        keywords,
        organization_domain,
        ...otherFilters
      } = req.query;

      // Build filters object - same logic as getCompanies
      const filters = {
        ...otherFilters
      };

      // Only add filters if they have values
      if (organizationName) filters.organizationName = organizationName;
      if (location) filters.location = location;
      if (industry) filters.industry = industry;
      if (employeeRange) filters.employeeRange = employeeRange;
      if (keywords) filters.keywords = keywords;
      if (organization_domain) filters.organization_domain = organization_domain;

      // Always include hasCompany filter for default state
      filters.hasCompany = hasCompany;

      console.log("[Companies] Get counts request:", { filters });

      // Get unique company counts using the deduplication service
      const result = await companyDeduplicationService.getUniqueCompanyCounts({
        filters,
        maxResults: 50000
      });

      res.status(200).json({
        success: true,
        data: {
          total: result.total,
          saved: result.saved,
          new: result.new
        },
        meta: result.meta
      });

    } catch (error) {
      console.error("Error getting company counts:", error);
      res.status(500).json({
        success: false,
        error: "Failed to get company counts",
        message: error.message
      });
    }
  },

  getCompanyById: async (req, res) => {
    try {
      const { id } = req.params;

      const mockCompany = {
        _id: id,
        company: "Test Company " + id,
        organization_name: "Test Company " + id,
        organizationWebsite: "https://test" + id + ".com",
        industry: "Technology",
        keywords: ["software", "tech"],
        employees: "100-500",
        location: "Test Location",
        is_saved: false
      };

      res.status(200).json(mockCompany);

    } catch (error) {
      console.error("Error fetching company:", error);
      res.status(500).json({ error: "Failed to fetch company" });
    }
  }
};

module.exports = companiesController;
