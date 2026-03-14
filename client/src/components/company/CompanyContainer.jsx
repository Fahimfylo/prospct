import { useEffect, useMemo } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import { useQuery } from "@tanstack/react-query";
import Pagination from "../search/Pagination";
import EditColumns from "../contact/EditColumns";
import CreateNewProperty from "../contact/CreateNewProperty";
import ExportContacts from "../contact/ExportContacts";
import CreateNewContact from "../contact/CreateNewContact";
import API_CONFIG from "../../utils/apiConstant";
import useStore from "../../store/store";
import { formatContact } from "../../utils/contactFormatter";

function CompanyContainer() {
  const { companyFilter, companySearchQuery, companyListId, filters, setFilters } = useStore();

  const page = filters.currentPage || 1;
  const perPage = filters.limit || 25;

  const BASE_URL = API_CONFIG.API_ENDPOINT;

  const { data: response, isLoading, error } = useQuery({
    queryKey: [
      "companies",
      companyFilter,
      companySearchQuery,
      companyListId,
      filters.currentPage,
      filters.limit,
    ],
    queryFn: async () => {
      const token = localStorage.getItem("accessToken") || Cookies.get("accessToken");

      // "All companies" should query the full dataset (not just saved items).
      // "My companies" and related filters continue to work against saved items.
      if (companyFilter === "all") {
        const res = await axios.post(
          `${BASE_URL}/api/search`,
          {
            filters: {
              currentPage: filters.currentPage || 1,
              limit: filters.limit || 25,
            },
          },
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        );

        if (res.status !== 200) {
          throw new Error("Failed to fetch companies");
        }

        return res.data;
      }

      const res = await axios.get(`${BASE_URL}/api/saved/list`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (res.status !== 200) {
        throw new Error("Failed to fetch saved contacts");
      }

      return res.data;
    },
    enabled: true,
    staleTime: 5 * 60_000,
    cacheTime: 30 * 60_000,
    keepPreviousData: true,
    refetchOnWindowFocus: false,
  });

  const savedItems = useMemo(() => {
    if (!response) return [];

    // Search endpoint returns { results, counts, page }
    if (response.results && Array.isArray(response.results)) {
      return response.results;
    }

    // Saved list endpoint may return array or { data: [...] }
    if (Array.isArray(response)) return response;
    if (Array.isArray(response.data)) return response.data;
    return [];
  }, [response]);

  const formattedCompanies = useMemo(() => {
    return savedItems
      .map((saved) => {
        const raw = saved?.contactId || saved?.itemId || saved;
        const formatted = raw ? formatContact(raw) : null;
        if (!formatted) return null;

        const listIdsRaw =
          saved?.listIds ||
          (saved?.listId ? [saved.listId] : []) ||
          (Array.isArray(saved?.list) ? saved.list : saved?.list ? [saved.list] : []);
        const listIds = Array.isArray(listIdsRaw)
          ? listIdsRaw.map((id) => String(id))
          : [];

        return {
          ...formatted,
          is_saved: companyFilter === "all" ? Boolean(saved?.is_saved) : true,
          listIds,
          createdAt: saved.createdAt || saved.updatedAt || null,
          source:
            raw._index ||
            raw._type ||
            raw._source?.source ||
            raw._source?.person_source ||
            raw._source?.organization_source ||
            "unknown",
        };
      })
      .filter(Boolean);
  }, [savedItems]);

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

          return String(fieldValue || "").toLowerCase().includes(value);
        }
        default:
          return true;
      }
    });
  }, [formattedCompanies, companyFilter, companySearchQuery, companyListId]);

  const totalItems = response?.counts?.total ?? filteredCompanies.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / perPage));

  // For "all companies" we rely on backend pagination. For saved items we paginate locally.
  const paginatedCompanies =
    companyFilter === "all"
      ? filteredCompanies
      : filteredCompanies.slice((page - 1) * perPage, page * perPage);

  useEffect(() => {
    // Reset to first page when any filter changes.
    setFilters("currentPage", 1);
  }, [companyFilter, companySearchQuery, companyListId, setFilters]);

  const paginationData = useMemo(() => {
    const savedCount = filteredCompanies.filter((c) => c.is_saved).length;
    const newCount = Math.max(0, totalItems - savedCount);
    return {
      total: totalItems,
      saved: savedCount,
      new: newCount,
    };
  }, [filteredCompanies, totalItems]);

  return (
    <div className="mx-4 w-full py-4 h-[100%] overflow-y-hidden">
      <div className="overflow-x-scroll">
        <table className="border border-gray-300 bg-white w-[1700px]">
          <thead className="">
            <tr>
              <th className="border w-16 py-3 px-4 text-center">
                <input type="checkbox" className="" />
              </th>
              <th className="border w-[300px] py-3 px-4 text-start">Name</th>
              <th className="border w-[300px] py-3 px-4 text-start">Domain</th>
              <th className="border w-[300px] py-3 px-4 text-start">Industry</th>
              <th className="border w-[200px] py-3 px-4 text-start">Employees</th>
              <th className="border w-[300px] py-3 px-4 text-start">Headquarters</th>
              <th className="border w-[300px] py-3 px-4 text-start">Created at</th>
              <th className="border w-[300px] py-3 px-4 text-start">Source</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={8} className="py-12">
                  <div className="flex items-center justify-center gap-3">
                    <div className="h-8 w-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
                    <span className="text-gray-600">Loading companies…</span>
                  </div>
                </td>
              </tr>
            )}
            {error && (
              <tr>
                <td colSpan={8} className="text-center py-12 text-red-600">
                  Error loading companies.
                </td>
              </tr>
            )}
            {!isLoading && !error && paginatedCompanies.length === 0 && (
              <tr>
                <td colSpan={8} className="text-center py-12 text-gray-500">
                  No companies to display.
                </td>
              </tr>
            )}
            {paginatedCompanies.map((company) => (
              <tr key={company._id} className="hover:bg-gray-50">
                <td className="border text-center">
                  <input type="checkbox" />
                </td>
                <td className="border py-2 px-4">
                  <div className="flex items-center">
                    <div className="w-7 h-7 bg-blue-500 text-white rounded-md flex items-center justify-center mr-2">
                      {company.company?.[0] || "C"}
                    </div>
                    <span>{company.company || "—"}</span>
                  </div>
                </td>
                <td className="border py-2 px-4">
                  {company.organizationWebsite || "—"}
                </td>
                <td className="border py-2 px-4">
                  {company.industry || "—"}
                </td>
                <td className="border py-2 px-4">
                  {company.employees || "—"}
                </td>
                <td className="border py-2 px-4">{company.location || "—"}</td>
                <td className="border py-2 px-4">
                  {company.createdAt
                    ? new Date(company.createdAt).toLocaleString()
                    : "—"}
                </td>
                <td className="border py-2 px-4">{company.source || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination data={paginationData} />
      <EditColumns />
      <CreateNewProperty />
      <ExportContacts />
      <CreateNewContact />
    </div>
  );
}

export default CompanyContainer;
