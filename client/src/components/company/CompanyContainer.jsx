import { useEffect, useMemo } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import { useQuery } from "@tanstack/react-query";
import { PulseLoader } from "react-spinners";

import Pagination from "../search/Pagination";
import EditCompanyColumns from "./EditCompanyColumns";
import CreateNewProperty from "../contact/CreateNewProperty";
import ExportContacts from "../contact/ExportContacts";
import CreateNewContact from "../contact/CreateNewContact";
import EmptyPage from "../common/EmptyPage";

import API_CONFIG from "../../utils/apiConstant";
import useStore from "../../store/store";
import { formatContact } from "../../utils/contactFormatter";

function CompanyContainer() {
  const {
    companyFilter,
    companySearchQuery,
    companyListId,
    filters,
    setFilters,
    checkedItems,
    toggleCheckedItems,
    toggleAllCheckedItems,
    setHasCompanyData,
    visibleCompanyColumns,
  } = useStore();

  const page = filters?.currentPage || 1;
  const perPage = filters?.limit || 25;

  const BASE_URL = API_CONFIG.API_ENDPOINT;

  const {
    data: response,
    isLoading,
    error,
  } = useQuery({
    queryKey: [
      "companies",
      companyFilter,
      companySearchQuery,
      companyListId,
      page,
      perPage,
    ],

    queryFn: async () => {
      const token =
        localStorage.getItem("userAccessToken") || Cookies.get("userAccessToken");

      if (companyFilter === "all") {
        const res = await axios.post(
          `${BASE_URL}/api/search`,
          {
            filters: {
              currentPage: page,
              limit: perPage,
            },
          },
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );

        if (res.status !== 200) {
          throw new Error("Failed to fetch companies");
        }

        return res.data;
      }

      const res = await axios.get(`${BASE_URL}/api/saved/list`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.status !== 200) {
        throw new Error("Failed to fetch saved contacts");
      }

      return res.data;
    },

    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    keepPreviousData: true,
    refetchOnWindowFocus: false,
  });

  const savedItems = useMemo(() => {
    if (!response) return [];

    if (Array.isArray(response?.results)) return response.results;

    if (Array.isArray(response)) return response;

    if (Array.isArray(response?.data)) return response.data;

    return [];
  }, [response]);

  const formattedCompanies = useMemo(() => {
    return savedItems
      .map((saved) => {
        // Use contactData from SavedContacts instead of contactId
        const raw = saved?.contactData || saved?.contactId || saved?.itemId || saved;

        const formatted = raw ? formatContact(raw) : null;
        if (!formatted) return null;

        // For "my" filter, only show companies (records with organization_name)
        if (companyFilter === "my") {
          const source = raw._source || raw;
          if (!source.organization_name) return null;
        }

        const listIdsRaw =
          saved?.listIds ||
          (saved?.listId ? [saved.listId] : []) ||
          (Array.isArray(saved?.list)
            ? saved.list
            : saved?.list
              ? [saved.list]
              : []);

        const listIds = Array.isArray(listIdsRaw)
          ? listIdsRaw.map((id) => String(id))
          : [];

        return {
          ...formatted,
          is_saved: companyFilter === "all" ? Boolean(saved?.is_saved) : true,
          listIds,
          createdAt: saved?.createdAt || saved?.updatedAt || null,
          source:
            raw?._index ||
            raw?._type ||
            raw?._source?.source ||
            raw?._source?.person_source ||
            raw?._source?.organization_source ||
            "unknown",
        };
      })
      .filter(Boolean);
  }, [savedItems, companyFilter]);

  const filteredCompanies = useMemo(() => {
    if (!companyFilter) return formattedCompanies;

    if (companyFilter === "list" && companyListId) {
      return formattedCompanies.filter((company) =>
        (company.listIds || []).includes(String(companyListId)),
      );
    }

    return formattedCompanies.filter((company) => {
      switch (companyFilter) {
        case "all":
          return true;

        case "my":
          return company.is_saved;

        case "custom": {
          if (!companySearchQuery?.trim()) return true;

          const raw = companySearchQuery.trim();
          const [field, ...rest] = raw.split(":");
          const value = rest.join(":").trim().toLowerCase();

          if (!field || !value) return true;

          const fieldValue = (() => {
            switch (field?.toLowerCase()) {
              case "domain":
                return company.organizationWebsite;
              case "industry":
                return company.industry;
              case "location":
                return company.location;
              case "name":
              default:
                return company.company;
            }
          })();

          return String(fieldValue || "")
            .toLowerCase()
            .includes(value);
        }

        default:
          return true;
      }
    });
  }, [formattedCompanies, companyFilter, companySearchQuery, companyListId]);

  // Helper: Calculate data completeness score for a company
  const getCompanyCompleteness = (company) => {
    const fields = [
      company.company,
      company.organizationWebsite,
      company.industry,
      company.employees,
      company.location,
    ];
    return fields.filter((f) => f && String(f).trim() && f !== "—").length;
  };

  // Sort by completeness and limit sparse entries
  const optimizedCompanies = useMemo(() => {
    const complete = filteredCompanies.filter((c) => getCompanyCompleteness(c) >= 3);
    const sparse = filteredCompanies
      .filter((c) => getCompanyCompleteness(c) < 3)
      .slice(0, 2); // Show max 2 sparse entries

    return [...complete, ...sparse];
  }, [filteredCompanies]);

  const totalItems = response?.counts?.total ?? optimizedCompanies.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / perPage));

  const paginatedCompanies =
    companyFilter === "all"
      ? optimizedCompanies
      : optimizedCompanies.slice((page - 1) * perPage, page * perPage);

  const isCompanyEmpty = !isLoading && !error && paginatedCompanies.length === 0;

  const allChecked =
    paginatedCompanies.length > 0 &&
    paginatedCompanies.every((company) =>
      checkedItems.some((item) => item._id === company._id),
    );

  // Column definitions for companies table
  const columnDefinitions = {
    "Name": { key: "company", label: "Name", width: "300px" },
    "Domain": { key: "organizationWebsite", label: "Domain", width: "300px" },
    "Industry": { key: "industry", label: "Industry", width: "300px" },
    "Employees": { key: "employees", label: "Employees", width: "200px" },
    "Headquarters": { key: "location", label: "Headquarters", width: "300px" },
    "Created at": { key: "createdAt", label: "Created at", width: "300px", isDate: true },
    "Source": { key: "source", label: "Source", width: "300px" },
  };

  // Get visible column definitions
  const visibleColumnDefs = visibleCompanyColumns
    .map(col => columnDefinitions[col])
    .filter(Boolean);

  const handleToggleAll = () => {
    toggleAllCheckedItems(allChecked ? [] : paginatedCompanies);
  };

  const handleToggleRow = (company) => {
    toggleCheckedItems(company);
  };

  useEffect(() => {
    setFilters("currentPage", 1);
  }, [companyFilter, companySearchQuery, companyListId, setFilters]);

  // Update store with data availability
  useEffect(() => {
    if (!isLoading && response !== undefined) {
      setHasCompanyData(savedItems.length > 0);
    }
  }, [isLoading, response, savedItems, setHasCompanyData]);

  const paginationData = useMemo(() => {
    const savedCount = optimizedCompanies.filter((c) => c.is_saved).length;

    const newCount = Math.max(0, totalItems - savedCount);

    return {
      total: totalItems,
      saved: savedCount,
      new: newCount,
    };
  }, [optimizedCompanies, totalItems]);

  if (isCompanyEmpty) {
    return (
      <div className="mx-4 w-full py-10 h-full overflow-y-hidden">
        <EmptyPage
          title="No companies to display"
          description="No saved companies match your filter criteria. Please adjust filters or add new companies."
        />
      </div>
    );
  }

  return (
    <div className="mx-4 w-full py-4 h-full overflow-y-hidden">
      <div className="overflow-x-auto">
        <table className="border border-gray-300 bg-white">
          <thead>
            <tr>
              <th className="border w-16 py-3 px-4 text-center">
                <input
                  type="checkbox"
                  checked={allChecked}
                  onChange={handleToggleAll}
                />
              </th>

              {visibleColumnDefs.map((col) => (
                <th key={col.key} className={`border ${col.width} py-3 px-4 text-start`}>
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={visibleColumnDefs.length + 1} className="py-12 text-center">
                  <div className="flex flex-col items-center justify-center space-y-4">
                    <PulseLoader color="#123abc" size={12} />
                    <span className="text-gray-500 font-medium">Loading companies...</span>
                  </div>
                </td>
              </tr>
            )}

            {error && (
              <tr>
                <td colSpan={visibleColumnDefs.length + 1} className="text-center py-12 text-red-600">
                  Error loading companies
                </td>
              </tr>
            )}

            {!isLoading && !error && paginatedCompanies.length === 0 && (
              <tr>
                <td colSpan={visibleColumnDefs.length + 1} className="text-center py-12 text-gray-500">
                  No companies to display
                </td>
              </tr>
            )}

            {paginatedCompanies.map((company) => {
              const isChecked = checkedItems.some(
                (item) => item._id === company._id,
              );

              return (
                <tr key={company._id} className="hover:bg-gray-50">
                  <td className="border text-center">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => handleToggleRow(company)}
                    />
                  </td>

                  {visibleColumnDefs.map((col) => (
                    <td key={col.key} className="border py-2 px-4">
                      {col.key === "company" ? (
                        <div className="flex items-center">
                          <div className="w-7 h-7 bg-blue-500 text-white rounded-md flex items-center justify-center mr-2">
                            {company.company?.[0] || "C"}
                          </div>
                          <span>{company.company || "—"}</span>
                        </div>
                      ) : col.isDate ? (
                        company[col.key]
                          ? new Date(company[col.key]).toLocaleString()
                          : "—"
                      ) : (
                        company[col.key] || "—"
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {paginationData.total > 0 && <Pagination data={paginationData} />}

      <EditCompanyColumns />
      <CreateNewProperty />
      <ExportContacts />
      <CreateNewContact />
    </div>
  );
}

export default CompanyContainer;
