import { useEffect, useMemo } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import { useQuery } from "@tanstack/react-query";

import Pagination from "../search/Pagination";
import EditColumns from "../contact/EditColumns";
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
        localStorage.getItem("accessToken") || Cookies.get("accessToken");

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
        const raw = saved?.contactId || saved?.itemId || saved;

        const formatted = raw ? formatContact(raw) : null;
        if (!formatted) return null;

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

  const totalItems = response?.counts?.total ?? filteredCompanies.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / perPage));

  const paginatedCompanies =
    companyFilter === "all"
      ? filteredCompanies
      : filteredCompanies.slice((page - 1) * perPage, page * perPage);

  const isCompanyEmpty = !isLoading && !error && paginatedCompanies.length === 0;

  const allChecked =
    paginatedCompanies.length > 0 &&
    paginatedCompanies.every((company) =>
      checkedItems.some((item) => item._id === company._id),
    );

  const handleToggleAll = () => {
    toggleAllCheckedItems(allChecked ? [] : paginatedCompanies);
  };

  const handleToggleRow = (company) => {
    toggleCheckedItems(company);
  };

  useEffect(() => {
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
        <table className="border border-gray-300 bg-white w-[1700px]">
          <thead>
            <tr>
              <th className="border w-16 py-3 px-4 text-center">
                <input
                  type="checkbox"
                  checked={allChecked}
                  onChange={handleToggleAll}
                />
              </th>

              <th className="border w-[300px] py-3 px-4 text-start">Name</th>
              <th className="border w-[300px] py-3 px-4 text-start">Domain</th>
              <th className="border w-[300px] py-3 px-4 text-start">
                Industry
              </th>
              <th className="border w-[200px] py-3 px-4 text-start">
                Employees
              </th>
              <th className="border w-[300px] py-3 px-4 text-start">
                Headquarters
              </th>
              <th className="border w-[300px] py-3 px-4 text-start">
                Created at
              </th>
              <th className="border w-[300px] py-3 px-4 text-start">Source</th>
            </tr>
          </thead>

          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={8} className="py-12 text-center">
                  Loading companies...
                </td>
              </tr>
            )}

            {error && (
              <tr>
                <td colSpan={8} className="text-center py-12 text-red-600">
                  Error loading companies
                </td>
              </tr>
            )}

            {!isLoading && !error && paginatedCompanies.length === 0 && (
              <tr>
                <td colSpan={8} className="text-center py-12 text-gray-500">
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

                  <td className="border py-2 px-4">
                    {company.location || "—"}
                  </td>

                  <td className="border py-2 px-4">
                    {company.createdAt
                      ? new Date(company.createdAt).toLocaleString()
                      : "—"}
                  </td>

                  <td className="border py-2 px-4">{company.source || "—"}</td>
                </tr>
              );
            })}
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
