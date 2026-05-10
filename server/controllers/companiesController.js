const companiesController = {
  getCompanies: async (req, res) => {
    try {
      const { 
        currentPage = 1, 
        limit = 25, 
        hasCompany = true,
        // Add other filters as needed
        ...req.query 
      } = req.query;

      console.log("[Companies] Request params:", filters);

      // For now, return mock data to test the UI
      const mockCompanies = [
        {
          _id: "1",
          company: "Test Company 1",
          organization_name: "Test Company 1",
          organizationWebsite: "https://test1.com",
          industry: "Technology",
          keywords: ["software", "tech"],
          employees: "100-500",
          location: "San Francisco, CA",
          is_saved: false
        },
        {
          _id: "2", 
          company: "Test Company 2",
          organization_name: "Test Company 2",
          organizationWebsite: "https://test2.com",
          industry: "Healthcare",
          keywords: ["medical", "health"],
          employees: "1000-5000",
          location: "New York, NY",
          is_saved: true
        },
        {
          _id: "3",
          company: "Test Company 3",
          organization_name: "Test Company 3",
          organizationWebsite: "https://test3.com",
          industry: "Finance",
          keywords: ["banking", "finance"],
          employees: "50-100",
          location: "London, UK",
          is_saved: false
        }
      ];

      res.status(200).json({
        results: mockCompanies,
        totalHits: mockCompanies.length
      });

    } catch (error) {
      console.error("Error fetching companies:", error);
      res.status(500).json({ error: "Failed to fetch companies" });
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
